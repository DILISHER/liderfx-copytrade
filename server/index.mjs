// CopyTrade Mini App backend.
// Node 22+, maxfiy kalitlar faqat env. Real pul/birja API ishlatilmaydi.
import http from 'node:http'
import crypto from 'node:crypto'
import { mkdirSync, createReadStream, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { traderAbout, validateRegistration } from './registration.mjs'
import { DatabaseSync } from 'node:sqlite'
import { isValid, parse } from '@telegram-apps/init-data-node'
import { deriveAccountKey, encryptText, decryptText, maskLogin, validateAccountInput, validateCopySettings, validateFollowList, validateFollowWeights, stepLot } from './mt5-accounts.mjs'
import { clipCaption, tradeOpenedAt, brokerOffsetMs, buildChartUrl, buildCloseCaption, buildOpenCaption, buildSaveCaption, buildSlChangeCaption, buildOwnStopsText, buildSkippedText, buildDetachedText, NOTE_BROKER_GAP, NOTE_OWN_STOPS, fmtPrice, tradeKeyboard, parseCommandCallback, commandTypeForAction, isCopyPosition } from './bot.mjs'
import { renderMt5Chart } from './mt5-chart.mjs'
import { parseChartTheme } from './chart-theme.mjs'
import { CHAT_SCHEMA, addMessage, countMessages, deleteMessage, listMessages, resolveThread } from './tradeChat.mjs'
import { CHANNEL_POST_SCHEMA, CHANNEL_SCHEMA, botCanPost, createChannels } from './channels.mjs'
import { listWins } from './winsFeed.mjs'
import { SUB_SCHEMAS, createSubscriptions } from './subscriptions.mjs'
import { computeStats, cleanHistory, monthResult, ratingScore } from './traderStats.mjs'
import { copierResults } from './copierResults.mjs'
import { PROP_SCHEMA, PHASES, validateProof, parseReviewCallback } from './propProof.mjs'
import { DEVICE_SCHEMA, createDeviceStore, createPinCodes, deviceLabel } from './security.mjs'
import { traderTicketFromComment, normalizeBalance } from '../vps/copy.mjs'

const PORT = Number(process.env.PORT || 8787)
const BOT_TOKEN = process.env.BOT_TOKEN
const SESSION_SECRET = process.env.SESSION_SECRET
const SESSION_TTL_SECONDS = Number(process.env.SESSION_TTL_SECONDS || 60 * 60 * 24 * 7)
const INIT_DATA_TTL_SECONDS = Number(process.env.INIT_DATA_TTL_SECONDS || 60 * 60 * 24)
const DB_PATH = process.env.DATABASE_PATH || 'server/data/copytrade.sqlite'
const CORS_ORIGINS = (process.env.CORS_ORIGIN || 'https://liderfx-copytrade.netlify.app,http://localhost:5173,http://localhost:4173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

// Faqat demo holat kalitlari. Haqiqiy order/sign API bu yerga qo'shilishdan oldin alohida tekshiruv kerak.
const ALLOWED_STATE_KEYS = new Set([
  'ct_copies_v1',
  'ct_balance_v1',
  'ct_joins_v1',
  'ct_notifs_v1',
  'ct_settings_v1',
  'ct_trade_notes_v1',
  'ct_registration_v1',
  'ct_saved_accounts_v1',
])

const MT5_AGENT_TOKEN = process.env.MT5_AGENT_TOKEN
const ACCOUNT_KEY = SESSION_SECRET ? deriveAccountKey(SESSION_SECRET) : null

const DATABASE_URL = process.env.DATABASE_URL
const usePostgres = Boolean(DATABASE_URL)
let db = null
let pgPool = null

const sqliteSchema = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    last_name TEXT,
    photo_url TEXT,
    language_code TEXT,
    agent_token_hash TEXT,
    agent_token_created_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_state (
    user_id INTEGER NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS mt5_accounts (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    login TEXT NOT NULL,
    server TEXT NOT NULL,
    account_type TEXT NOT NULL,
    secret TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    status_message TEXT,
    lot_mode TEXT NOT NULL DEFAULT 'proportional',
    lot_value REAL NOT NULL DEFAULT 0,
    max_lot REAL NOT NULL DEFAULT 5,
    balance REAL,
    currency TEXT,
    follow_trader_ids TEXT,
    follow_weights TEXT,
    paused INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, login, server)
  );
  CREATE TABLE IF NOT EXISTS mt5_positions (
    account_id TEXT PRIMARY KEY,
    positions TEXT NOT NULL,
    balance REAL,
    equity REAL,
    profit REAL,
    margin REAL,
    free_margin REAL,
    margin_level REAL,
    candles TEXT,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS trade_trackers (
    account_id TEXT NOT NULL,
    ticket INTEGER NOT NULL,
    user_id INTEGER,
    role TEXT,
    symbol TEXT,
    type INTEGER,
    volume REAL,
    entry REAL,
    sl REAL,
    tp REAL,
    initial_sl REAL,
    contract REAL,
    is_copy INTEGER,
    opened_at INTEGER,
    open_message_id INTEGER,
    xavfsiz_sent INTEGER,
    mod_history TEXT,
    last_price REAL,
    last_profit REAL,
    close_price REAL,
    close_time INTEGER,
    close_reason TEXT,
    closed_notified_at INTEGER,
    PRIMARY KEY (account_id, ticket)
  );
  CREATE TABLE IF NOT EXISTS mt5_commands (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    result_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    claimed_at TEXT
  );
`

const postgresSchema = `
  CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    last_name TEXT,
    photo_url TEXT,
    language_code TEXT,
    agent_token_hash TEXT,
    agent_token_created_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS app_state (
    user_id BIGINT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS mt5_accounts (
    id TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    role TEXT NOT NULL,
    login TEXT NOT NULL,
    server TEXT NOT NULL,
    account_type TEXT NOT NULL,
    secret TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    status_message TEXT,
    lot_mode TEXT NOT NULL DEFAULT 'proportional',
    lot_value REAL NOT NULL DEFAULT 0,
    max_lot REAL NOT NULL DEFAULT 5,
    balance REAL,
    currency TEXT,
    follow_trader_ids TEXT,
    follow_weights TEXT,
    paused INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, login, server)
  );
  CREATE TABLE IF NOT EXISTS mt5_positions (
    account_id TEXT PRIMARY KEY,
    positions TEXT NOT NULL,
    balance REAL,
    equity REAL,
    profit REAL,
    candles TEXT,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS trade_trackers (
    account_id TEXT NOT NULL,
    ticket INTEGER NOT NULL,
    user_id BIGINT,
    role TEXT,
    symbol TEXT,
    type INTEGER,
    volume REAL,
    entry REAL,
    sl REAL,
    tp REAL,
    initial_sl REAL,
    contract REAL,
    is_copy INTEGER,
    opened_at INTEGER,
    open_message_id INTEGER,
    xavfsiz_sent INTEGER,
    mod_history TEXT,
    last_price REAL,
    last_profit REAL,
    close_price REAL,
    close_time INTEGER,
    close_reason TEXT,
    closed_notified_at INTEGER,
    PRIMARY KEY (account_id, ticket)
  );
  CREATE TABLE IF NOT EXISTS mt5_commands (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    user_id BIGINT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    result_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    claimed_at TEXT
  );
`

if (usePostgres) {
  const { Pool } = await import('pg')
  pgPool = new Pool({
    connectionString: DATABASE_URL,
    ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
    // Baza boshqa qit'ada: har safar yangi ulanish ochish yarim soniyadan ko'p oladi, shuning uchun ochiq ushlab turamiz.
    max: 6,
    idleTimeoutMillis: 5 * 60 * 1000,
    keepAlive: true,
  })
  await pgPool.query(postgresSchema)
  await pgPool.query(CHAT_SCHEMA)
  // Supabase'ning ochiq REST API'si orqali o'qilmasin (server jadval egasi sifatida ishlaydi).
  await pgPool.query('ALTER TABLE trade_comments ENABLE ROW LEVEL SECURITY')
} else {
  mkdirSync(dirname(DB_PATH), { recursive: true })
  db = new DatabaseSync(DB_PATH)
  db.exec(sqliteSchema)
  db.exec(CHAT_SCHEMA)
}

// Eski bazaga yangi ustunlarni qo'shamiz (migratsiya).
async function ensureAccountColumns() {
  const columns = [
    ['lot_mode', "TEXT NOT NULL DEFAULT 'proportional'"],
    ['lot_value', 'REAL NOT NULL DEFAULT 0'],
    ['max_lot', 'REAL NOT NULL DEFAULT 5'],
    ['balance', 'REAL'],
    ['currency', 'TEXT'],
    ['follow_trader_ids', 'TEXT'],
    ['follow_weights', 'TEXT'],
    ['paused', 'INTEGER NOT NULL DEFAULT 0'],
    ['trade_mode', 'TEXT'],
    ['chart_theme', 'TEXT'],
  ]
  if (pgPool) {
    for (const [name, definition] of columns) {
      await pgPool.query(`ALTER TABLE mt5_accounts ADD COLUMN IF NOT EXISTS ${name} ${definition}`)
    }
    return
  }
  const existing = new Set(db.prepare('PRAGMA table_info(mt5_accounts)').all().map((row) => row.name))
  for (const [name, definition] of columns) {
    if (!existing.has(name)) db.exec(`ALTER TABLE mt5_accounts ADD COLUMN ${name} ${definition}`)
  }
}
async function ensurePositionsColumn() {
  if (pgPool) {
    await pgPool.query('ALTER TABLE mt5_positions ADD COLUMN IF NOT EXISTS candles TEXT')
    return
  }
  const existing = new Set(db.prepare('PRAGMA table_info(mt5_positions)').all().map((row) => row.name))
  if (!existing.has('candles')) db.exec('ALTER TABLE mt5_positions ADD COLUMN candles TEXT')
}
await ensurePositionsColumn()
// Ulangan qurilmalar jadvali va ombori.
if (pgPool) {
  await pgPool.query(DEVICE_SCHEMA)
  await pgPool.query('ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY')
} else db.exec(DEVICE_SCHEMA)
const devices = createDeviceStore(async (sql, params) => {
  if (!pgPool) return db.prepare(sql).all(...params)
  let n = 0
  return (await pgPool.query(sql.replace(/\?/g, () => `$${++n}`), params)).rows
})
const pinCodes = createPinCodes()

const STATS_SCHEMA = 'CREATE TABLE IF NOT EXISTS trader_stats (account_id TEXT PRIMARY KEY, stats TEXT NOT NULL, updated_at TEXT NOT NULL)'
// Eslab qolingan MT5 parollari (shifrlangan). Hisob uzilsa ham qoladi, foydalanuvchi «×» bilan o'chiradi.
const SECRET_SCHEMA = 'CREATE TABLE IF NOT EXISTS mt5_saved_secrets (user_id BIGINT NOT NULL, login TEXT NOT NULL, server TEXT NOT NULL, secret TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, login, server))'
for (const schema of [PROP_SCHEMA, STATS_SCHEMA, SECRET_SCHEMA]) {
  if (pgPool) await pgPool.query(schema)
  else db.exec(schema)
}
if (pgPool) {
  await pgPool.query('ALTER TABLE prop_proofs ENABLE ROW LEVEL SECURITY')
  await pgPool.query('ALTER TABLE trader_stats ENABLE ROW LEVEL SECURITY')
  await pgPool.query('ALTER TABLE mt5_saved_secrets ENABLE ROW LEVEL SECURITY')
}
async function dbQuery(sql, params = []) {
  if (!pgPool) return db.prepare(sql).all(...params)
  let n = 0
  return (await pgPool.query(sql.replace(/\?/g, () => `$${++n}`), params)).rows
}

if (pgPool) {
  await pgPool.query(CHANNEL_SCHEMA)
  await pgPool.query('ALTER TABLE trader_channels ENABLE ROW LEVEL SECURITY')
  await pgPool.query(CHANNEL_POST_SCHEMA)
  await pgPool.query('ALTER TABLE channel_posts ENABLE ROW LEVEL SECURITY')
} else { db.exec(CHANNEL_SCHEMA); db.exec(CHANNEL_POST_SCHEMA) }
const channels = createChannels(dbQuery, (method, payload) => tgSend(method, payload), { send: channelSend, edit: channelEdit })

for (const schema of SUB_SCHEMAS) {
  if (pgPool) await pgPool.query(schema)
  else db.exec(schema)
}
if (pgPool) {
  await pgPool.query('ALTER TABLE trader_prices ENABLE ROW LEVEL SECURITY')
  await pgPool.query('ALTER TABLE sub_payments ENABLE ROW LEVEL SECURITY')
}
const subs = createSubscriptions(dbQuery)

async function traderAccount(accountId) {
  return (await dbQuery("SELECT id, user_id FROM mt5_accounts WHERE id = ? AND role = 'trader'", [accountId]))[0] ?? null
}

// Hujjatlarni tasdiqlovchi Telegram foydalanuvchisi.
const ADMIN_TELEGRAM_ID = Number(process.env.ADMIN_TELEGRAM_ID || 0)

async function tgSendDocument(chatId, file, name, caption, keyboard) {
  const form = new FormData()
  form.set('chat_id', String(chatId))
  form.set('caption', caption)
  if (keyboard) form.set('reply_markup', JSON.stringify(keyboard))
  form.set('document', new Blob([file.data], { type: file.type }), `${name}.${file.ext}`)
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) })
  const data = await response.json()
  if (!data.ok) throw new Error(`Telegram sendDocument: ${data.description ?? response.status}`)
}

async function reviewProof(query, review) {
  if (!ADMIN_TELEGRAM_ID || query.from?.id !== ADMIN_TELEGRAM_ID) return answerCallback(query.id, 'Faqat tekshiruvchi uchun', true)
  const status = review.approve ? 'approved' : 'rejected'
  const row = (await dbQuery("UPDATE prop_proofs SET status = ?, reviewed_at = ? WHERE id = ? AND status = 'pending' RETURNING user_id, firm, phase",
    [status, new Date().toISOString(), review.id]))[0]
  if (!row) return answerCallback(query.id, 'Bu ariza allaqachon ko‘rilgan', true)
  await tgSend('sendMessage', { chat_id: Number(row.user_id), text: `${row.firm} (${PHASES[row.phase]}) hujjatingiz ${review.approve ? '✅ tasdiqlandi va profilingizda ko‘rinadi.' : '❌ rad etildi.'}` }).catch(() => {})
  return answerCallback(query.id, review.approve ? '✅ Tasdiqlandi' : '❌ Rad etildi', true)
}

// Treyderning ochiq sahifasi: faqat foizlar va tasdiqlangan hujjatlar.
async function traderProfile(accountId, viewerId) {
  const account = (await dbQuery("SELECT id, user_id, server, account_type, trade_mode FROM mt5_accounts WHERE id = ? AND role = 'trader'", [accountId]))[0]
  if (!account) return null
  const userId = Number(account.user_id)
  const own = Number(viewerId) === userId
  const [user, state, statsRows, proofs, unlocked, price, paidUntil] = await Promise.all([
    getUser(userId),
    getState(userId, 'ct_registration_v1'),
    dbQuery('SELECT stats, updated_at FROM trader_stats WHERE account_id = ?', [accountId]),
    dbQuery("SELECT firm, phase, account_size, payout FROM prop_proofs WHERE user_id = ? AND status = 'approved' ORDER BY reviewed_at DESC", [userId]),
    subs.hasAccess(viewerId, accountId, userId),
    subs.price(accountId),
    own ? 0 : subs.paidUntil(viewerId, accountId),
  ])
  let reg = {}
  try { reg = JSON.parse(state?.value ?? '{}') } catch {}
  const stats = statsRows[0]
  const registered = reg.role === 'trader'
  return {
    id: account.id,
    name: [reg.firstName, reg.lastName].filter(Boolean).join(' ') || user?.first_name || 'Treyder',
    server: account.server,
    about: traderAbout(reg),
    tradeMode: account.trade_mode ?? null,
    tradingSince: registered ? reg.tradingSince || null : null,
    // Ijtimoiy tarmoqlar hozircha yopiq: serverdan chiqmaydi.
    socials: {},
    fee: registered && Number(reg.fee) > 0 ? Number(reg.fee) : null,
    // Ochiq bitimlar — faqat obunasi borlarga (yoki bepul treyderda).
    positions: unlocked
      ? parsePositionsJson((await getPositionsMap([accountId])).get(accountId)?.positions ?? '[]')
        .map((p) => ({ symbol: p.symbol, side: Number(p.type) === 1 ? 'SELL' : 'BUY', entry: p.price_open }))
      : [],
    price,
    locked: !unlocked,
    own,
    paidUntil: own ? null : paidUntil || null,
    stats: stats ? JSON.parse(stats.stats) : null,
    copiers: await copierResults(chatDb, accountId),
    score: ratingScore(stats ? JSON.parse(stats.stats) : null, proofs),
    statsUpdatedAt: stats?.updated_at ?? null,
    proofs: proofs.map((p) => ({ firm: p.firm, phase: PHASES[p.phase], accountSize: p.account_size == null ? null : Number(p.account_size), payout: p.payout == null ? null : Number(p.payout) })),
  }
}

// Profilda "Bildirishnomalar" o'chirilgan bo'lsa botga bitim xabari yuborilmaydi.
async function botMuted(userId) {
  try {
    const row = await getState(userId, 'ct_settings_v1')
    return Boolean(row) && JSON.parse(row.value)?.enabled === false
  } catch { return false }
}

async function ensureTrackerColumn() {
  if (pgPool) {
    await pgPool.query('ALTER TABLE trade_trackers ADD COLUMN IF NOT EXISTS closed_notified_at INTEGER')
    return
  }
  const existing = new Set(db.prepare('PRAGMA table_info(trade_trackers)').all().map((row) => row.name))
  if (!existing.has('closed_notified_at')) db.exec('ALTER TABLE trade_trackers ADD COLUMN closed_notified_at INTEGER')
}
await ensureTrackerColumn()

async function ensurePositionsExtraColumns() {
  const columns = [
    ['margin', 'REAL'],
    ['free_margin', 'REAL'],
    ['margin_level', 'REAL'],
  ]
  if (pgPool) {
    for (const [name, definition] of columns) {
      await pgPool.query(`ALTER TABLE mt5_positions ADD COLUMN IF NOT EXISTS ${name} ${definition}`)
    }
    return
  }
  const existing = new Set(db.prepare('PRAGMA table_info(mt5_positions)').all().map((row) => row.name))
  for (const [name, definition] of columns) {
    if (!existing.has(name)) db.exec(`ALTER TABLE mt5_positions ADD COLUMN ${name} ${definition}`)
  }
}
await ensurePositionsExtraColumns()

async function ensureTrackerCloseColumns() {
  const columns = [
    ['close_price', 'REAL'],
    ['close_time', 'INTEGER'],
    ['close_reason', 'TEXT'],
    ['source_ticket', 'BIGINT'],
    ['open_balance', 'REAL'],
  ]
  if (pgPool) {
    for (const [name, definition] of columns) {
      await pgPool.query(`ALTER TABLE trade_trackers ADD COLUMN IF NOT EXISTS ${name} ${definition}`)
    }
    return
  }
  const existing = new Set(db.prepare('PRAGMA table_info(trade_trackers)').all().map((row) => row.name))
  for (const [name, definition] of columns) {
    if (!existing.has(name)) db.exec(`ALTER TABLE trade_trackers ADD COLUMN ${name} ${definition}`)
  }
}
await ensureTrackerCloseColumns()

// Millisekundli vaqt va katta MT5 ticketlari INTEGER (32 bit) ga sig'maydi: Postgres'da yozuv
// xato berib, bitim tarixi saqlanmay qolardi.
if (pgPool) {
  for (const column of ['ticket', 'opened_at', 'closed_notified_at', 'open_message_id']) {
    const { rows } = await pgPool.query(
      `SELECT data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'trade_trackers' AND column_name = $1`, [column])
    if (rows[0]?.data_type === 'integer') await pgPool.query(`ALTER TABLE trade_trackers ALTER COLUMN ${column} TYPE BIGINT`)
  }
  // REAL (float4) narxni yaxlitlab yuboradi (49471.48 -> 49471.5) va qayta ishga tushgach soxta
  // "O'zgartirildi" chiqardi.
  for (const column of ['volume', 'entry', 'sl', 'tp', 'initial_sl', 'contract', 'last_price', 'last_profit', 'close_price', 'open_balance']) {
    const { rows } = await pgPool.query(
      `SELECT data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'trade_trackers' AND column_name = $1`, [column])
    if (rows[0]?.data_type === 'real') await pgPool.query(`ALTER TABLE trade_trackers ALTER COLUMN ${column} TYPE DOUBLE PRECISION USING ${column}::text::double precision`)
  }
}

await ensureAccountColumns()

async function ensureUserColumns() {
  const columns = [
    ['agent_token_hash', 'TEXT'],
    ['agent_token_created_at', 'TEXT'],
    ['tz', 'TEXT'],
  ]
  if (pgPool) {
    for (const [name, definition] of columns) {
      await pgPool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${name} ${definition}`)
    }
    return
  }
  const existing = new Set(db.prepare('PRAGMA table_info(users)').all().map((row) => row.name))
  for (const [name, definition] of columns) {
    if (!existing.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${definition}`)
  }
}
await ensureUserColumns()

// O'quvchining vaqt mintaqasi (ilova yuboradi): xabarlardagi vaqt va grafik shunga qarab yoziladi.
const userTzCache = new Map()
function validTz(value) {
  if (typeof value !== 'string' || !value || value.length > 64) return null
  try { new Intl.DateTimeFormat('en-GB', { timeZone: value }); return value } catch { return null }
}
async function saveUserTz(userId, tz) {
  userTzCache.set(Number(userId), tz)
  if (pgPool) await pgPool.query('UPDATE users SET tz = $1 WHERE id = $2', [tz, userId])
  else db.prepare('UPDATE users SET tz = ? WHERE id = ?').run(tz, userId)
}
async function userTz(userId) {
  const key = Number(userId)
  if (userTzCache.has(key)) return userTzCache.get(key)
  let tz = null
  try {
    const row = pgPool
      ? (await pgPool.query('SELECT tz FROM users WHERE id = $1', [userId])).rows[0]
      : db.prepare('SELECT tz FROM users WHERE id = ?').get(userId)
    tz = validTz(row?.tz)
    userTzCache.set(key, tz)
  } catch (e) { console.error('[tz]', e.message) }
  return tz
}

// Telegram IDlari 2^31 dan katta bo'lishi mumkin (masalan 5524653337) — INTEGER sig'dirmaydi.
async function ensureBigIntUserIds() {
  if (!pgPool) return
  const statements = [
    'ALTER TABLE app_state DROP CONSTRAINT IF EXISTS app_state_user_id_fkey',
    'ALTER TABLE app_state ALTER COLUMN user_id TYPE BIGINT',
    'ALTER TABLE users ALTER COLUMN id TYPE BIGINT',
    'ALTER TABLE mt5_accounts ALTER COLUMN user_id TYPE BIGINT',
    'ALTER TABLE mt5_commands ALTER COLUMN user_id TYPE BIGINT',
    'ALTER TABLE trade_trackers ALTER COLUMN user_id TYPE BIGINT',
    `DO $$ BEGIN
       IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'app_state_user_id_fkey') THEN
         ALTER TABLE app_state ADD CONSTRAINT app_state_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
       END IF;
     END $$`,
  ]
  for (const sql of statements) {
    try { await pgPool.query(sql) } catch (error) { console.error('bigint migratsiya ogohlantirish:', error.message) }
  }
}
await ensureBigIntUserIds()

const upsertUserSql = `
  INSERT INTO users (id, username, first_name, last_name, photo_url, language_code, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    username=excluded.username,
    first_name=excluded.first_name,
    last_name=excluded.last_name,
    photo_url=excluded.photo_url,
    language_code=excluded.language_code,
    updated_at=excluded.updated_at
`

async function upsertUser(id, username, first_name, last_name, photo_url, language_code) {
  const now = new Date().toISOString()
  if (pgPool) {
    const sql = `
      INSERT INTO users (id, username, first_name, last_name, photo_url, language_code, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT(id) DO UPDATE SET
        username=excluded.username,
        first_name=excluded.first_name,
        last_name=excluded.last_name,
        photo_url=excluded.photo_url,
        language_code=excluded.language_code,
        updated_at=excluded.updated_at
    `
    await pgPool.query(sql, [id, username, first_name, last_name, photo_url, language_code, now])
    return
  }
  db.prepare(upsertUserSql).run(id, username, first_name, last_name, photo_url, language_code, now)
}

async function getUser(id) {
  if (pgPool) {
    const result = await pgPool.query('SELECT id, username, first_name, last_name, photo_url, language_code FROM users WHERE id = $1', [id])
    return result.rows[0]
  }
  return db.prepare('SELECT id, username, first_name, last_name, photo_url, language_code FROM users WHERE id = ?').get(id)
}

async function getState(userId, key) {
  if (pgPool) {
    const result = await pgPool.query('SELECT value FROM app_state WHERE user_id = $1 AND key = $2', [userId, key])
    return result.rows[0]
  }
  return db.prepare('SELECT value FROM app_state WHERE user_id = ? AND key = ?').get(userId, key)
}

async function putState(userId, key, value) {
  const now = new Date().toISOString()
  if (pgPool) {
    const sql = `
      INSERT INTO app_state (user_id, key, value, updated_at) VALUES ($1, $2, $3, $4)
      ON CONFLICT(user_id, key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
    `
    await pgPool.query(sql, [userId, key, value, now])
    return
  }
  db.prepare(`
    INSERT INTO app_state (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
  `).run(userId, key, value, now)
}

const ACCOUNT_COLUMNS = 'id, user_id, role, login, server, account_type, status, status_message, lot_mode, lot_value, max_lot, balance, currency, follow_trader_ids, follow_weights, paused, trade_mode, chart_theme, created_at, updated_at'

function parseIdList(raw) {
  try { const value = JSON.parse(raw || '[]'); return Array.isArray(value) ? value.filter((x) => typeof x === 'string') : [] } catch { return [] }
}

function parsePositionsJson(raw) {
  try { const value = JSON.parse(raw); return Array.isArray(value) ? value : [] } catch { return [] }
}

// Nusxa hajmi: fix lot yoki o‘suvchi lot (step); eski proporsional/foiz sozlamalari 0.01 lot deb olinadi.
function fixedLot(row) {
  const value = Number(row.lot_value)
  if (row.lot_mode === 'step' && value > 0) return { lotMode: 'step', lotValue: value }
  return { lotMode: 'fixed', lotValue: row.lot_mode === 'fixed' && value > 0 ? value : 0.01 }
}

function publicAccount(row, posRow = null) {
  const liveBalance = posRow?.balance != null ? Number(posRow.balance) : null
  return {
    id: row.id,
    role: row.role,
    login: row.login,
    loginMasked: maskLogin(row.login),
    server: row.server,
    accountType: row.account_type,
    // Brokerdan agent orqali aniqlangan haqiqiy rejim (demo | live).
    tradeMode: row.trade_mode ?? null,
    status: row.status,
    statusMessage: row.status_message ?? null,
    ...fixedLot(row),
    maxLot: Number(row.max_lot ?? 5),
    balance: liveBalance != null && Number.isFinite(liveBalance) ? liveBalance : (row.balance == null ? null : Number(row.balance)),
    currency: row.currency ?? null,
    followTraderIds: parseIdList(row.follow_trader_ids),
    followWeights: parseWeights(row.follow_weights),
    paused: Boolean(row.paused),
    chartTheme: parseChartTheme(row.chart_theme),
    // Agent yuboradigan jonli ochiq pozitsiyalar (Portfel kartasi uchun).
    positions: posRow ? parsePositionsJson(posRow.positions) : [],
    equity: posRow?.equity == null ? null : Number(posRow.equity),
    profit: posRow?.profit == null ? null : Number(posRow.profit),
    margin: posRow?.margin == null ? null : Number(posRow.margin),
    freeMargin: posRow?.free_margin == null ? null : Number(posRow.free_margin),
    marginLevel: posRow?.margin_level == null ? null : Number(posRow.margin_level),
    positionsUpdatedAt: posRow?.updated_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function listMt5Accounts(userId) {
  if (pgPool) {
    const result = await pgPool.query(`SELECT ${ACCOUNT_COLUMNS} FROM mt5_accounts WHERE user_id = $1 ORDER BY created_at DESC`, [userId])
    return result.rows
  }
  return db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM mt5_accounts WHERE user_id = ? ORDER BY created_at DESC`).all(userId)
}

async function saveMt5Account(userId, value) {
  const now = new Date().toISOString()
  const secret = encryptText(value.password, ACCOUNT_KEY)
  const id = crypto.randomUUID()
  if (pgPool) {
    const result = await pgPool.query(
      `INSERT INTO mt5_accounts (id, user_id, role, login, server, account_type, secret, status, status_message, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending',NULL,$8,$8)
       ON CONFLICT (user_id, login, server) DO UPDATE SET
         role = excluded.role,
         account_type = excluded.account_type,
         secret = excluded.secret,
         status = 'pending',
         status_message = NULL,
         updated_at = excluded.updated_at
       RETURNING ${ACCOUNT_COLUMNS}`,
      [id, userId, value.role, value.login, value.server, value.accountType, secret, now],
    )
    return result.rows[0]
  }
  db.prepare(
    `INSERT INTO mt5_accounts (id, user_id, role, login, server, account_type, secret, status, status_message, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,'pending',NULL,?,?)
     ON CONFLICT(user_id, login, server) DO UPDATE SET
       role = excluded.role,
       account_type = excluded.account_type,
       secret = excluded.secret,
       status = 'pending',
       status_message = NULL,
       updated_at = excluded.updated_at`,
  ).run(id, userId, value.role, value.login, value.server, value.accountType, secret, now, now)
  return db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM mt5_accounts WHERE user_id = ? AND login = ? AND server = ?`).get(userId, value.login, value.server)
}

async function rememberSecret(userId, login, server, secret) {
  await dbQuery(
    `INSERT INTO mt5_saved_secrets (user_id, login, server, secret, updated_at) VALUES (?,?,?,?,?)
     ON CONFLICT (user_id, login, server) DO UPDATE SET secret = excluded.secret, updated_at = excluded.updated_at`,
    [userId, login, server, secret, new Date().toISOString()],
  )
}

// Saqlangan yoki hozir ulangan hisobning paroli (faqat shu foydalanuvchiniki).
async function findSecret(userId, login, server) {
  for (const table of ['mt5_saved_secrets', 'mt5_accounts']) {
    const row = (await dbQuery(`SELECT secret FROM ${table} WHERE user_id = ? AND login = ? AND server = ?`, [userId, login, server]))[0]
    if (row) return row.secret
  }
  return null
}

// Telefonga faqat qaysi hisobning paroli borligi qaytadi, parolning o'zi emas.
async function listSavedPasswords(userId) {
  return dbQuery(
    'SELECT login, server FROM mt5_saved_secrets WHERE user_id = ? UNION SELECT login, server FROM mt5_accounts WHERE user_id = ?',
    [userId, userId],
  )
}

async function deleteMt5Account(userId, id) {
  // Uzishdan oldin parolni eslab qolamiz (qayta ulashda yozmaslik uchun).
  const row = (await dbQuery('SELECT login, server, secret FROM mt5_accounts WHERE id = ? AND user_id = ?', [id, userId]))[0]
  if (row) await rememberSecret(userId, row.login, row.server, row.secret)
  if (pgPool) {
    const result = await pgPool.query('DELETE FROM mt5_accounts WHERE id = $1 AND user_id = $2', [id, userId])
    if (result.rowCount > 0) await pgPool.query('DELETE FROM mt5_positions WHERE account_id = $1', [id])
    return result.rowCount > 0
  }
  const result = db.prepare('DELETE FROM mt5_accounts WHERE id = ? AND user_id = ?').run(id, userId)
  if (result.changes > 0) db.prepare('DELETE FROM mt5_positions WHERE account_id = ?').run(id)
  return result.changes > 0
}

async function getAccountSettings(userId, id) {
  if (pgPool) {
    const result = await pgPool.query(
      'SELECT lot_mode, lot_value, max_lot FROM mt5_accounts WHERE id = $1 AND user_id = $2',
      [id, userId],
    )
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT lot_mode, lot_value, max_lot FROM mt5_accounts WHERE id = ? AND user_id = ?').get(id, userId) ?? null
}

async function setMt5AccountSettings(userId, id, settings) {
  const now = new Date().toISOString()
  if (pgPool) {
    const result = await pgPool.query(
      'UPDATE mt5_accounts SET lot_mode = $1, lot_value = $2, max_lot = $3, updated_at = $4 WHERE id = $5 AND user_id = $6',
      [settings.lotMode, settings.lotValue, settings.maxLot, now, id, userId],
    )
    return result.rowCount > 0
  }
  const result = db.prepare('UPDATE mt5_accounts SET lot_mode = ?, lot_value = ?, max_lot = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .run(settings.lotMode, settings.lotValue, settings.maxLot, now, id, userId)
  return result.changes > 0
}

async function getAccountById(id) {
  if (pgPool) {
    const result = await pgPool.query('SELECT id, role FROM mt5_accounts WHERE id = $1', [id])
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT id, role FROM mt5_accounts WHERE id = ?').get(id) ?? null
}

// Grafik ranglari treyderniki: treyder hisobida o'ziniki, nusxalovchida u tanlagan treyderniki. null = standart.
async function chartThemeFor(accountId) {
  try {
    let row = (await dbQuery('SELECT role, follow_trader_ids, chart_theme FROM mt5_accounts WHERE id = ?', [accountId]))[0]
    if (row?.role === 'copier') {
      const traderId = parseIdList(row.follow_trader_ids)[0]
      row = traderId ? (await dbQuery('SELECT chart_theme FROM mt5_accounts WHERE id = ?', [traderId]))[0] : null
    }
    return parseChartTheme(row?.chart_theme)
  } catch { return null }
}

function parseWeights(text) {
  try {
    const value = text ? JSON.parse(text) : {}
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch { return {} }
}

async function setAccountFollowWeights(userId, id, weights) {
  const now = new Date().toISOString()
  const json = JSON.stringify(weights)
  if (pgPool) {
    const result = await pgPool.query('UPDATE mt5_accounts SET follow_weights = $1, updated_at = $2 WHERE id = $3 AND user_id = $4', [json, now, id, userId])
    return result.rowCount > 0
  }
  return db.prepare('UPDATE mt5_accounts SET follow_weights = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(json, now, id, userId).changes > 0
}

async function setAccountFollowList(userId, id, list) {
  const now = new Date().toISOString()
  const json = JSON.stringify(list ?? [])
  if (pgPool) {
    const result = await pgPool.query('UPDATE mt5_accounts SET follow_trader_ids = $1, updated_at = $2 WHERE id = $3 AND user_id = $4', [json, now, id, userId])
    return result.rowCount > 0
  }
  const result = db.prepare('UPDATE mt5_accounts SET follow_trader_ids = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(json, now, id, userId)
  return result.changes > 0
}

async function setAccountPaused(userId, id, paused) {
  const now = new Date().toISOString()
  const value = paused ? 1 : 0
  if (pgPool) {
    const result = await pgPool.query('UPDATE mt5_accounts SET paused = $1, updated_at = $2 WHERE id = $3 AND user_id = $4', [value, now, id, userId])
    return result.rowCount > 0
  }
  const result = db.prepare('UPDATE mt5_accounts SET paused = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(value, now, id, userId)
  return result.changes > 0
}

async function setMt5AccountRole(userId, id, role) {
  const now = new Date().toISOString()
  if (pgPool) {
    const result = await pgPool.query(
      'UPDATE mt5_accounts SET role = $1, updated_at = $2 WHERE id = $3 AND user_id = $4',
      [role, now, id, userId],
    )
    return result.rowCount > 0
  }
  const result = db.prepare('UPDATE mt5_accounts SET role = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(role, now, id, userId)
  return result.changes > 0
}

async function listAccountsForAgent(agentUserId = null) {
  const rows = pgPool
    ? (await pgPool.query(`SELECT ${ACCOUNT_COLUMNS}, secret FROM mt5_accounts ORDER BY created_at ASC`)).rows
    : db.prepare(`SELECT ${ACCOUNT_COLUMNS}, secret FROM mt5_accounts ORDER BY created_at ASC`).all()
  // Treyder egasi nomi (agent logi uchun).
  let names = new Map()
  try {
    const users = pgPool
      ? (await pgPool.query('SELECT id, first_name, username FROM users')).rows
      : db.prepare('SELECT id, first_name, username FROM users').all()
    names = new Map(users.map((u) => [Number(u.id), u.first_name || u.username || null]))
  } catch {}
  // Treyder tanlamagan nusxalovchi hech kimni nusxalamaydi. Bo'sh ro'yxat agentda "hammasi" degani, shu sabab 'none'.
  const effectiveFollow = (row) => {
    const list = parseIdList(row.follow_trader_ids)
    return row.role !== 'copier' || list.length ? list : ['none']
  }
  const balances = await getPositionsMap(rows.map((row) => row.id))
  const agentLot = (row) => {
    const lot = fixedLot(row)
    if (lot.lotMode !== 'step') return lot
    const balance = normalizeBalance(balances.get(row.id)?.balance ?? row.balance ?? 0, row.currency)
    return { lotMode: 'fixed', lotValue: stepLot(balance, lot.lotValue) }
  }
  const mapRow = (row, password, positionsOnly) => ({
    id: row.id,
    userId: row.user_id,
    ownerName: names.get(Number(row.user_id)) ?? null,
    role: row.role,
    login: row.login,
    server: row.server,
    accountType: row.account_type,
    status: row.status,
    statusMessage: row.status_message ?? null,
    ...agentLot(row),
    maxLot: Number(row.max_lot ?? 5),
    balance: row.balance == null ? null : Number(row.balance),
    currency: row.currency ?? null,
    followTraderIds: effectiveFollow(row),
    followWeights: parseWeights(row.follow_weights),
    paused: Boolean(row.paused),
    positionsOnly: Boolean(positionsOnly),
    password,
  })
  const decrypt = (row) => { try { return decryptText(row.secret, ACCOUNT_KEY) } catch { return null } }
  // Master agent: hammasi parol bilan (bitta PC, bitta egasi — eski rejim).
  if (agentUserId == null) return rows.map((row) => mapRow(row, decrypt(row), false))
  // Shaxsiy agent: o'z hisoblari parol bilan; kuzatiladigan treyderlar faqat
  // pozitsiya manbai sifatida (parolsiz) — nusxa server orqali olinadi.
  const mine = rows.filter((row) => Number(row.user_id) === Number(agentUserId))
  const copiers = mine.filter((row) => row.role === 'copier')
  const followIds = new Set(copiers.flatMap(effectiveFollow))
  const traders = rows.filter((row) => row.role === 'trader'
    && Number(row.user_id) !== Number(agentUserId)
    && followIds.has(row.id))
  return [
    ...mine.map((row) => mapRow(row, decrypt(row), false)),
    ...traders.map((row) => mapRow(row, null, true)),
  ]
}

// Agent uchun ruxsat etilgan treyderlar: master -> hammasi (null), shaxsiy -> to'plam.
async function authorizedTraderIds(agentUserId) {
  if (agentUserId == null) return null
  const rows = pgPool
    ? (await pgPool.query('SELECT id, role, follow_trader_ids FROM mt5_accounts WHERE user_id = $1', [agentUserId])).rows
    : db.prepare('SELECT id, role, follow_trader_ids FROM mt5_accounts WHERE user_id = ?').all(agentUserId)
  const copiers = rows.filter((row) => row.role === 'copier')
  const set = new Set(rows.filter((row) => row.role === 'trader').map((row) => row.id))
  for (const row of copiers) for (const id of parseIdList(row.follow_trader_ids)) set.add(id)
  return set
}

async function getAccountFull(id) {
  if (pgPool) {
    const result = await pgPool.query(`SELECT ${ACCOUNT_COLUMNS} FROM mt5_accounts WHERE id = $1`, [id])
    return result.rows[0] ?? null
  }
  return db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM mt5_accounts WHERE id = ?`).get(id) ?? null
}

async function setAccountStatus(id, status, message, balance = null, currency = null) {
  const now = new Date().toISOString()
  if (pgPool) {
    const result = await pgPool.query(
      `UPDATE mt5_accounts SET status = $1, status_message = $2, updated_at = $3,
         balance = COALESCE($4, balance), currency = COALESCE($5, currency)
       WHERE id = $6`,
      [status, message ?? null, now, balance, currency, id],
    )
    return result.rowCount > 0
  }
  const result = db.prepare(
    `UPDATE mt5_accounts SET status = ?, status_message = ?, updated_at = ?,
       balance = COALESCE(?, balance), currency = COALESCE(?, currency)
     WHERE id = ?`,
  ).run(status, message ?? null, now, balance, currency, id)
  return result.changes > 0
}

function cleanPositions(input) {
  if (!Array.isArray(input)) return null
  const out = []
  const numOr0 = (value) => { const n = Number(value); return Number.isFinite(n) ? n : 0 }
  for (const item of input.slice(0, 100)) {
    if (!item || typeof item !== 'object') continue
    const ticket = Number(item.ticket)
    if (!Number.isFinite(ticket) || ticket <= 0) continue
    out.push({
      ticket,
      symbol: String(item.symbol ?? '').slice(0, 32),
      type: Number(item.type) === 1 ? 1 : 0,
      volume: numOr0(item.volume),
      price_open: numOr0(item.price_open),
      price_current: numOr0(item.price_current),
      sl: numOr0(item.sl),
      tp: numOr0(item.tp),
      profit: numOr0(item.profit),
      magic: numOr0(item.magic),
      comment: String(item.comment ?? '').slice(0, 64),
      time: Math.round(numOr0(item.time)),
      seenAt: Math.round(numOr0(item.seenAt)),
      contract: numOr0(item.contract),
      manualSl: item.manualSl === true,
      manualTp: item.manualTp === true,
      late: Math.max(0, Math.min(3600, Math.round(numOr0(item.late)))),
      detached: item.detached === true,
      traderClosed: item.traderClosed === true,
    })
  }
  return out
}

function cleanCandles(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const out = {}
  for (const [rawSymbol, rowsRaw] of Object.entries(input).slice(0, 60)) {
    const symbol = String(rawSymbol).slice(0, 32)
    if (!Array.isArray(rowsRaw)) continue
    const rows = []
    for (const row of rowsRaw.slice(-120)) {
      if (!Array.isArray(row) || row.length < 5) continue
      const nums = row.slice(0, 5).map(Number)
      if (!nums.every(Number.isFinite) || !(nums[0] > 0) || nums[2] < nums[3]) continue
      const spread = Number(row[5])
      rows.push(spread > 0 ? [...nums, spread] : nums)
    }
    if (rows.length) out[symbol] = rows
  }
  return out
}

// M1 va M15 shamlar faqat xotirada turadi (bazaga M5 yoziladi): agent ularni har 15 soniyada yangilaydi.
const extraCandles = new Map() // accountId -> { "SIMVOL|M1": rows, "SIMVOL|M15": rows }

function candlesFor(accountId, candlesMap, symbol, tf) {
  return tf === 'M5' ? candlesMap?.[symbol] : extraCandles.get(accountId)?.[`${symbol}|${tf}`]
}

// Botdagi grafik M1; M1 hali kelmagan bo'lsa M5.
function botCandles(accountId, candlesMap, symbol) {
  return candlesFor(accountId, candlesMap, symbol, 'M1') ?? candlesMap?.[symbol]
}

function fallbackContract(symbol) {
  const s = String(symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (s.startsWith('XAU')) return 100
  if (s.startsWith('XAG')) return 5000
  if (s.includes('BTC') || s.includes('ETH')) return 1
  if (s.length === 6) return 100000
  return 1
}

function contractFor(posLike, symbol) {
  const c = Number(posLike?.contract)
  return Number.isFinite(c) && c > 0 ? c : fallbackContract(symbol)
}

function expectedAt(entry, level, side, volume, contract) {
  const diff = side === 'SELL' ? (entry - level) : (level - entry)
  return diff * (Number(volume) || 0) * (Number(contract) || 0)
}

function cleanClosed(input) {
  if (!Array.isArray(input)) return []
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
  const out = []
  for (const item of input.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue
    const ticket = Number(item.ticket)
    if (!Number.isFinite(ticket) || ticket <= 0) continue
    out.push({
      ticket,
      symbol: String(item.symbol ?? '').slice(0, 32),
      type: Number(item.type) === 1 ? 1 : 0,
      volume: num(item.volume),
      openPrice: num(item.openPrice),
      closePrice: num(item.closePrice),
      profit: num(item.profit),
      closeTime: Math.round(num(item.closeTime)),
      contract: num(item.contract),
      sl: num(item.sl),
      tp: num(item.tp),
      openTime: Math.round(num(item.openTime)),
      openedAt: Math.round(num(item.openedAt)),
      closedAt: Math.round(num(item.closedAt)),
      fromHistory: item.fromHistory === true,
      reason: String(item.reason ?? '').slice(0, 32),
    })
  }
  return out
}

async function setTradeMode(id, mode) {
  if (pgPool) {
    await pgPool.query('UPDATE mt5_accounts SET trade_mode = $2 WHERE id = $1 AND trade_mode IS DISTINCT FROM $2', [id, mode])
    return
  }
  db.prepare('UPDATE mt5_accounts SET trade_mode = ? WHERE id = ? AND trade_mode IS NOT ?').run(mode, id, mode)
}

async function setAccountPositions(id, positions, balance, equity, profit, candlesJson = null, margin = null, freeMargin = null, marginLevel = null) {
  const now = new Date().toISOString()
  const json = JSON.stringify(positions)
  if (pgPool) {
    const found = await pgPool.query('SELECT id FROM mt5_accounts WHERE id = $1', [id])
    if (!found.rows.length) return false
    await pgPool.query(
      `INSERT INTO mt5_positions (account_id, positions, balance, equity, profit, candles, updated_at, margin, free_margin, margin_level)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT(account_id) DO UPDATE SET positions=excluded.positions, balance=excluded.balance,
         equity=excluded.equity, profit=excluded.profit, candles=excluded.candles, updated_at=excluded.updated_at,
         margin=excluded.margin, free_margin=excluded.free_margin, margin_level=excluded.margin_level`,
      [id, json, balance, equity, profit, candlesJson, now, margin, freeMargin, marginLevel],
    )
    return true
  }
  const exists = db.prepare('SELECT id FROM mt5_accounts WHERE id = ?').get(id)
  if (!exists) return false
  db.prepare(
    `INSERT INTO mt5_positions (account_id, positions, balance, equity, profit, candles, updated_at, margin, free_margin, margin_level)
     VALUES (?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(account_id) DO UPDATE SET positions=excluded.positions, balance=excluded.balance,
       equity=excluded.equity, profit=excluded.profit, candles=excluded.candles, updated_at=excluded.updated_at,
       margin=excluded.margin, free_margin=excluded.free_margin, margin_level=excluded.margin_level`,
  ).run(id, json, balance, equity, profit, candlesJson, now, margin, freeMargin, marginLevel)
  return true
}

async function getPositionsMap(ids) {
  const map = new Map()
  if (!ids.length) return map
  if (pgPool) {
    const result = await pgPool.query(
      'SELECT account_id, positions, balance, equity, profit, candles, updated_at, margin, free_margin, margin_level FROM mt5_positions WHERE account_id = ANY($1)',
      [ids],
    )
    for (const row of result.rows) map.set(row.account_id, row)
    return map
  }
  const stmt = db.prepare('SELECT account_id, positions, balance, equity, profit, candles, updated_at, margin, free_margin, margin_level FROM mt5_positions WHERE account_id = ?')
  for (const id of ids) {
    const row = stmt.get(id)
    if (row) map.set(row.account_id, row)
  }
  return map
}

const COMMAND_TYPES = new Set(['close_all', 'breakeven', 'close'])

async function findAccountForUser(accountId, userId) {
  if (!accountId) return null
  if (pgPool) {
    const result = await pgPool.query('SELECT id, user_id, role, login, server, currency FROM mt5_accounts WHERE id = $1 AND user_id = $2', [accountId, userId])
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT id, user_id, role, login, server, currency FROM mt5_accounts WHERE id = ? AND user_id = ?').get(accountId, userId) ?? null
}

async function getAccountBasic(id) {
  if (pgPool) {
    const result = await pgPool.query('SELECT id, user_id, role, login, server, currency FROM mt5_accounts WHERE id = $1', [id])
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT id, user_id, role, login, server, currency FROM mt5_accounts WHERE id = ?').get(id) ?? null
}

async function createCommand(accountId, userId, type) {
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  if (type === 'close_all') saveMarks.set(accountId, Date.now())
  if (pgPool) {
    await pgPool.query(
      "INSERT INTO mt5_commands (id, account_id, user_id, type, status, created_at, updated_at) VALUES ($1,$2,$3,$4,'pending',$5,$5)",
      [id, accountId, userId, type, now],
    )
  } else {
    db.prepare(
      "INSERT INTO mt5_commands (id, account_id, user_id, type, status, created_at, updated_at) VALUES (?,?,?,?,'pending',?,?)",
    ).run(id, accountId, userId, type, now, now)
  }
  return { id, accountId, userId, type, status: 'pending', resultMessage: null, createdAt: now, updatedAt: now }
}

function publicCommand(row) {
  // Eski PC agent 'close_one' ni tushunmaydi va "0 ta ..." deb qaytaradi — bu muvaffaqiyat emas.
  const outdated = String(row.type).startsWith('close:') && String(row.result_message ?? '').startsWith('0 ta')
  return {
    id: row.id,
    accountId: row.account_id,
    type: row.type,
    status: outdated ? 'failed' : row.status,
    resultMessage: outdated ? 'Yopilmadi: kompyuterdagi LiderFX agentini yangilash kerak' : row.result_message ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function getCommandForUser(id, userId) {
  if (pgPool) {
    const result = await pgPool.query('SELECT * FROM mt5_commands WHERE id = $1 AND user_id = $2', [id, userId])
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT * FROM mt5_commands WHERE id = ? AND user_id = ?').get(id, userId) ?? null
}

async function listPendingCommands(limit = 20, userId = null) {
  const now = new Date().toISOString()
  const staleBefore = new Date(Date.now() - 30000).toISOString()
  let rows
  if (pgPool) {
    rows = (await pgPool.query(
      `SELECT c.id, c.account_id, c.type, a.role, a.login FROM mt5_commands c
       JOIN mt5_accounts a ON a.id = c.account_id
       WHERE (c.status = 'pending' OR (c.status = 'processing' AND c.claimed_at < $1))
         AND ($3::bigint IS NULL OR c.user_id = $3)
       ORDER BY c.created_at ASC LIMIT $2`,
      [staleBefore, limit, userId == null ? null : Number(userId)],
    )).rows
    for (const row of rows) {
      await pgPool.query("UPDATE mt5_commands SET status = 'processing', claimed_at = $1, updated_at = $1 WHERE id = $2", [now, row.id])
    }
  } else {
    rows = db.prepare(
      `SELECT c.id AS id, c.account_id AS account_id, c.type AS type, a.role AS role, a.login AS login
       FROM mt5_commands c JOIN mt5_accounts a ON a.id = c.account_id
       WHERE (c.status = 'pending' OR (c.status = 'processing' AND c.claimed_at < ?))
         AND (? IS NULL OR c.user_id = ?)
       ORDER BY c.created_at ASC LIMIT ?`,
    ).all(staleBefore, userId == null ? null : Number(userId), userId == null ? null : Number(userId), limit)
    const claim = db.prepare("UPDATE mt5_commands SET status = 'processing', claimed_at = ?, updated_at = ? WHERE id = ?")
    for (const row of rows) claim.run(now, now, row.id)
  }
  // Bitta bitimni yopish bazada 'close:<ticket>' ko'rinishida saqlanadi.
  return rows.map((row) => {
    const one = /^close:(\d+)$/.exec(row.type)
    return { id: row.id, accountId: row.account_id, type: one ? 'close_one' : row.type, ...(one ? { ticket: Number(one[1]) } : {}), role: row.role, login: row.login }
  })
}

async function setCommandResult(id, status, message) {
  const now = new Date().toISOString()
  if (pgPool) {
    const result = await pgPool.query(
      'UPDATE mt5_commands SET status = $1, result_message = $2, updated_at = $3 WHERE id = $4',
      [status, message ?? null, now, id],
    )
    return result.rowCount > 0
  }
  const result = db.prepare('UPDATE mt5_commands SET status = ?, result_message = ?, updated_at = ? WHERE id = ?')
    .run(status, message ?? null, now, id)
  return result.changes > 0
}

function hashAgentToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

async function findUserIdByTokenHash(hash) {
  if (pgPool) {
    const result = await pgPool.query('SELECT id FROM users WHERE agent_token_hash = $1', [hash])
    return result.rows[0]?.id ?? null
  }
  const row = db.prepare('SELECT id FROM users WHERE agent_token_hash = ?').get(hash)
  return row?.id ?? null
}

async function setUserAgentToken(userId, hash, createdAt) {
  if (pgPool) {
    await pgPool.query('UPDATE users SET agent_token_hash = $1, agent_token_created_at = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3', [hash, createdAt, userId])
    return
  }
  db.prepare('UPDATE users SET agent_token_hash = ?, agent_token_created_at = ?, updated_at = ? WHERE id = ?').run(hash, createdAt, new Date().toISOString(), userId)
}

async function getUserAgentTokenInfo(userId) {
  let row
  if (pgPool) {
    const result = await pgPool.query('SELECT agent_token_hash, agent_token_created_at FROM users WHERE id = $1', [userId])
    row = result.rows[0]
  } else {
    row = db.prepare('SELECT agent_token_hash, agent_token_created_at FROM users WHERE id = ?').get(userId)
  }
  return { hasToken: Boolean(row?.agent_token_hash), createdAt: row?.agent_token_created_at ?? null }
}

// Master token (MT5_AGENT_TOKEN) -> userId null (hammasi). Shaxsiy token -> userId.
async function verifyAgentToken(req) {
  const given = String(req.headers['x-agent-token'] ?? '')
  if (MT5_AGENT_TOKEN && given.length === MT5_AGENT_TOKEN.length
    && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(MT5_AGENT_TOKEN))) {
    return { ok: true, userId: null }
  }
  if (!given) return { ok: false, code: 401, error: 'Agent token kerak' }
  const userId = await findUserIdByTokenHash(hashAgentToken(given))
  if (userId != null) return { ok: true, userId }
  if (!MT5_AGENT_TOKEN) return { ok: false, code: 503, error: 'MT5_AGENT_TOKEN sozlanmagan' }
  return { ok: false, code: 401, error: 'Agent token yaroqsiz' }
}

async function agentCanAccessAccount(auth, accountId) {
  if (auth.userId == null) return true
  const basic = await getAccountBasic(accountId)
  return Boolean(basic) && Number(basic.user_id) === Number(auth.userId)
}

function base64urlJson(value) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')
}

function signSession(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
}

function createSession(userId, deviceId) {
  const now = Math.floor(Date.now() / 1000)
  const payload = base64urlJson({ uid: userId, did: deviceId, iat: now, exp: now + SESSION_TTL_SECONDS })
  return `${payload}.${signSession(payload)}`
}

function verifySession(header) {
  // { userId, deviceId } qaytaradi; qurilma holati alohida tekshiriladi.
  if (!SESSION_SECRET) throw new Error('SESSION_SECRET sozlanmagan')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : ''
  const [payload, signature] = token.split('.')
  if (!payload || !signature) throw new Error('Session token kerak')

  const expected = signSession(payload)
  const sig = Buffer.from(signature, 'base64url')
  const exp = Buffer.from(expected, 'base64url')
  if (sig.length !== exp.length || !crypto.timingSafeEqual(sig, exp)) throw new Error('Session token yaroqsiz')

  const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  if (!data.uid || !data.did || !data.exp || data.exp < Math.floor(Date.now() / 1000)) throw new Error('Session token muddati tugagan')
  return { userId: data.uid, deviceId: data.did }
}

function readJson(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > limit) {
        reject(new Error('Body juda katta'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch {
        reject(new Error('JSON noto‘g‘ri'))
      }
    })
    req.on('error', reject)
  })
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

function cors(req, res) {
  const origin = req.headers.origin
  if (origin && CORS_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  // Brauzer har so'rovdan oldin ruxsatni qayta so'ramasin.
  res.setHeader('Access-Control-Max-Age', '86400')
}

async function sendTelegramMessage(userId, text) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: userId, text, disable_notification: true, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(15000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(`Telegram xabar yuborilmadi: ${data.description ?? response.status}`)
  return data.result
}

// ---- Telegram bot: grafik-vijdet xabarlari + SAVE/XAVFSIZ inline tugmalari (polling) ----

// Tarmoq uzilsa (fetch failed) xabar yo'qolmasin: 1, 3 va 8 soniyadan keyin qayta urinadi.
async function telegramFetch(url, options, timeoutMs = 15000) {
  for (const waitMs of [1000, 3000, 8000, 0]) {
    try {
      return await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) })
    } catch (error) {
      // TypeError — ulanish bo'lmadi; taymautda takrorlanmaydi (xabar yetgan bo'lishi mumkin).
      if (!waitMs || error?.name !== 'TypeError') throw error
      await new Promise((resolve) => setTimeout(resolve, waitMs))
    }
  }
}

async function tgSend(method, payload, timeoutMs = 15000) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const response = await telegramFetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, timeoutMs)
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    const err = new Error(`Telegram ${method}: ${data.description ?? response.status}`)
    err.retryAfter = data.parameters?.retry_after
    throw err
  }
  return data.result
}

async function telegramPhoto(userId) {
  const { photos } = await tgSend('getUserProfilePhotos', { user_id: userId, limit: 1 })
  const sizes = photos?.[0] ?? []
  const size = sizes.find((s) => s.width >= 160) ?? sizes.at(-1)
  if (!size) return null
  const { file_path: filePath } = await tgSend('getFile', { file_id: size.file_id })
  const response = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`, { signal: AbortSignal.timeout(15000) })
  return response.ok ? Buffer.from(await response.arrayBuffer()) : null
}

// Bitim tarixi: ochilish + SL/TP o'zgarishlari (vaqtlari bilan) — yopilish skrinshoti uchun.
const tradeTrackers = new Map()
const notifiedCloses = new Map() // "accountId:ticket" -> ts (takroriy yopilish xabarini bloklash)
const openAttempted = new Map() // "accountId:ticket" -> ts (ochilish xabari bir marta; baseline/fresh chalkashuvidan himoya)
const saveMarks = new Map() // accountId -> oxirgi SAVE (close_all) buyrug'i vaqti
const recentCloses = [] // {symbol, side, closedAt} — nusxa yopilish sababi uchun

function trackerKey(accountId, ticket) { return `${accountId}:${ticket}` }

// 🤖 — treyder ochgan/nusxa bitimlar, 🙋 — follower o'zi ochgan qo'lda bitimlar.
function originEmojiFor(account, pos, tr) {
  return account?.role === 'trader' || tr?.isCopy || isCopyPosition(pos) ? '🤖' : '🙋'
}

function priceDigitsOf(entry) {
  const v = Math.abs(Number(entry) || 0)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

const chatDb = {
  async all(sql, params = []) {
    if (!pgPool) return db.prepare(sql).all(...params)
    let n = 0
    return (await pgPool.query(sql.replace(/\?/g, () => `$${++n}`), params)).rows
  },
  async run(sql, params = []) {
    if (!pgPool) { db.prepare(sql).run(...params); return }
    await chatDb.all(sql, params)
  },
}

// Nusxa bitim qaysi treyder ticketidan olinganini eslab qolamiz (chat ipi uchun).
async function saveSourceTicket(tr) {
  if (!tr.sourceTicket) return
  try {
    // Balans ochiq bitim natijasini o'z ichiga olmaydi: lentadagi foiz shunga nisbatan hisoblanadi.
    await chatDb.run(
      `UPDATE trade_trackers SET source_ticket = ?, open_balance = COALESCE(open_balance,
         (SELECT balance FROM mt5_positions WHERE account_id = ?), (SELECT balance FROM mt5_accounts WHERE id = ?))
       WHERE account_id = ? AND ticket = ?`,
      [tr.sourceTicket, tr.accountId, tr.accountId, tr.accountId, tr.ticket])
  } catch (e) { console.error('[sourceTicket]', e.message) }
}

const persistQueue = new Map()
// Bitta bitim yozuvlari navbat bilan: eski holat yangisining ustidan yozilib qolmasin.
function persistTracker(tr) {
  if (!tr) return Promise.resolve()
  const key = `${tr.accountId}:${tr.ticket}`
  const next = (persistQueue.get(key) || Promise.resolve()).then(() => writeTracker(tr))
  persistQueue.set(key, next)
  void next.finally(() => { if (persistQueue.get(key) === next) persistQueue.delete(key) })
  return next
}

async function writeTracker(tr) {
  try {
    const hist = JSON.stringify(tr.modHistory ?? [])
    if (pgPool) {
      await pgPool.query(
        `INSERT INTO trade_trackers (account_id, ticket, user_id, role, symbol, type, volume, entry, sl, tp, initial_sl, contract, is_copy, opened_at, open_message_id, xavfsiz_sent, mod_history, last_price, last_profit)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         ON CONFLICT(account_id, ticket) DO UPDATE SET sl=excluded.sl, tp=excluded.tp, contract=excluded.contract,
           open_message_id=COALESCE(excluded.open_message_id, trade_trackers.open_message_id),
           xavfsiz_sent=excluded.xavfsiz_sent, mod_history=excluded.mod_history,
           last_price=excluded.last_price, last_profit=excluded.last_profit`,
        [tr.accountId, tr.ticket, tr.userId ?? null, tr.role ?? null, tr.symbol, tr.type, tr.volume, tr.entry, tr.sl, tr.tp, tr.initialSl, tr.contract || 0, tr.isCopy ? 1 : 0, tr.openedAt, tr.openMessageId ?? null, tr.xavfsizSent ? 1 : 0, hist, tr.lastPrice || 0, tr.lastProfit || 0],
      )
    } else {
      db.prepare(
        `INSERT INTO trade_trackers (account_id, ticket, user_id, role, symbol, type, volume, entry, sl, tp, initial_sl, contract, is_copy, opened_at, open_message_id, xavfsiz_sent, mod_history, last_price, last_profit)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(account_id, ticket) DO UPDATE SET sl=excluded.sl, tp=excluded.tp, contract=excluded.contract,
           open_message_id=COALESCE(excluded.open_message_id, trade_trackers.open_message_id),
           xavfsiz_sent=excluded.xavfsiz_sent, mod_history=excluded.mod_history,
           last_price=excluded.last_price, last_profit=excluded.last_profit`,
      ).run(tr.accountId, tr.ticket, tr.userId ?? null, tr.role ?? null, tr.symbol, tr.type, tr.volume, tr.entry, tr.sl, tr.tp, tr.initialSl, tr.contract || 0, tr.isCopy ? 1 : 0, tr.openedAt, tr.openMessageId ?? null, tr.xavfsizSent ? 1 : 0, hist, tr.lastPrice || 0, tr.lastProfit || 0)
    }
  } catch (e) { console.error('[persistTracker]', e.message) }
}

async function getClosedNotifiedAt(accountId, ticket) {
  try {
    const row = pgPool
      ? (await pgPool.query('SELECT closed_notified_at FROM trade_trackers WHERE account_id = $1 AND ticket = $2', [accountId, ticket])).rows[0]
      : db.prepare('SELECT closed_notified_at FROM trade_trackers WHERE account_id = ? AND ticket = ?').get(accountId, ticket)
    return row?.closed_notified_at ? Number(row.closed_notified_at) : 0
  } catch { return 0 }
}

async function recordCloseInfo(accountId, ticket, closePrice, closeTimeSec, reason, profitValue) {
  try {
    const price = Number(closePrice) || null
    const timeSec = Number(closeTimeSec) > 0 ? Math.round(Number(closeTimeSec)) : null
    const rsn = reason ? String(reason).slice(0, 32) : null
    const finalProfit = Number.isFinite(Number(profitValue)) ? Number(profitValue) : null
    if (pgPool) {
      await pgPool.query(
        `INSERT INTO trade_trackers (account_id, ticket, close_price, close_time, close_reason, last_profit) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT(account_id, ticket) DO UPDATE SET close_price = COALESCE(excluded.close_price, trade_trackers.close_price),
           close_time = COALESCE(excluded.close_time, trade_trackers.close_time),
           close_reason = COALESCE(excluded.close_reason, trade_trackers.close_reason),
           last_profit = COALESCE(excluded.last_profit, trade_trackers.last_profit)`,
        [accountId, ticket, price, timeSec, rsn, finalProfit],
      )
    } else {
      db.prepare(
        `INSERT INTO trade_trackers (account_id, ticket, close_price, close_time, close_reason, last_profit) VALUES (?,?,?,?,?,?)
         ON CONFLICT(account_id, ticket) DO UPDATE SET close_price = COALESCE(excluded.close_price, trade_trackers.close_price),
           close_time = COALESCE(excluded.close_time, trade_trackers.close_time),
           close_reason = COALESCE(excluded.close_reason, trade_trackers.close_reason),
           last_profit = COALESCE(excluded.last_profit, trade_trackers.last_profit)`,
      ).run(accountId, ticket, price, timeSec, rsn, finalProfit)
    }
  } catch {}
}

async function markClosedNotified(accountId, ticket, ts) {
  try {
    if (pgPool) {
      await pgPool.query(
        `INSERT INTO trade_trackers (account_id, ticket, closed_notified_at) VALUES ($1,$2,$3)
         ON CONFLICT(account_id, ticket) DO UPDATE SET closed_notified_at = excluded.closed_notified_at`,
        [accountId, ticket, ts],
      )
      await pgPool.query('DELETE FROM trade_trackers WHERE close_time IS NOT NULL AND closed_notified_at < $1', [Date.now() - 180 * 86400000])
    } else {
      db.prepare(
        `INSERT INTO trade_trackers (account_id, ticket, closed_notified_at) VALUES (?,?,?)
         ON CONFLICT(account_id, ticket) DO UPDATE SET closed_notified_at = excluded.closed_notified_at`,
      ).run(accountId, ticket, ts)
      db.prepare('DELETE FROM trade_trackers WHERE close_time IS NOT NULL AND closed_notified_at < ?').run(Date.now() - 180 * 86400000)
    }
  } catch {}
}

// Qisqa ochib-yopilgan bitim uchun tracker DB da closed_notified_at bilan qoladi.
// Keyingi ochilish xabari shu ticketda xotira trackerida ochilish xabarisiz qolgani uchun
// yopilish xabari yakka (ochilishsiz) ketishi mumkin — bu normal holat, dedupe saqlanadi.
async function clearClosedTombstone(accountId, ticket) {
  try {
    if (pgPool) {
      await pgPool.query('UPDATE trade_trackers SET closed_notified_at = NULL WHERE account_id = $1 AND ticket = $2', [accountId, ticket])
    } else {
      db.prepare('UPDATE trade_trackers SET closed_notified_at = NULL WHERE account_id = ? AND ticket = ?').run(accountId, ticket)
    }
  } catch {}
}

async function deleteTrackerRow(accountId, ticket) {
  try {
    if (pgPool) await pgPool.query('DELETE FROM trade_trackers WHERE account_id = $1 AND ticket = $2', [accountId, ticket])
    else db.prepare('DELETE FROM trade_trackers WHERE account_id = ? AND ticket = ?').run(accountId, ticket)
  } catch {}
}

async function hydrateTrackers(account) {
  if (!account?.id) return
  try {
    const rows = pgPool
      ? (await pgPool.query('SELECT * FROM trade_trackers WHERE account_id = $1', [account.id])).rows
      : db.prepare('SELECT * FROM trade_trackers WHERE account_id = ?').all(account.id)
    for (const row of rows) {
      const key = trackerKey(account.id, row.ticket)
      if (tradeTrackers.has(key) || row.closed_notified_at) continue
      let modHistory = []
      try { modHistory = row.mod_history ? JSON.parse(row.mod_history) : [] } catch {}
      tradeTrackers.set(key, {
        accountId: account.id, ticket: Number(row.ticket), userId: account.user_id, role: account.role,
        symbol: row.symbol || '', type: Number(row.type) || 0, volume: Number(row.volume) || 0,
        entry: Number(row.entry) || 0, sl: Number(row.sl) || 0, tp: Number(row.tp) || 0,
        initialSl: Number(row.initial_sl) || 0, contract: Number(row.contract) || 0,
        isCopy: Number(row.is_copy) === 1, openedAt: Number(row.opened_at) || Date.now(),
        openMessageId: row.open_message_id ? Number(row.open_message_id) : null,
        sourceTicket: Number(row.source_ticket) || null,
        xavfsizSent: Number(row.xavfsiz_sent) === 1, modHistory: Array.isArray(modHistory) ? modHistory : [],
        lastPrice: Number(row.last_price) || 0, lastProfit: Number(row.last_profit) || 0,
      })
    }
  } catch {}
}

// Ochilgan vaqt: agent ko'rgan payt; bo'lmasa (agent qayta yoqilgan yoki eski) broker vaqtidan.
function openedAtOf(pos) {
  if (Number(pos.seenAt) > 0) return Number(pos.seenAt)
  const brokerOpenedAt = Number(pos.time) * 1000
  return brokerOpenedAt > 0 ? brokerOpenedAt + brokerOffsetMs(brokerOpenedAt) : Date.now()
}

function trackOpen(account, pos) {
  if (!account) return
  const key = trackerKey(account.id, pos.ticket)
  if (tradeTrackers.has(key)) return
  const openedAt = openedAtOf(pos)
  tradeTrackers.set(key, {
    accountId: account.id, ticket: Number(pos.ticket), userId: account.user_id, role: account.role,
    symbol: pos.symbol, type: Number(pos.type), volume: pos.volume,
    entry: Number(pos.price_open) || 0, sl: Number(pos.sl) || 0, tp: Number(pos.tp) || 0,
    initialSl: Number(pos.sl) || 0,
    modHistory: [],
    isCopy: isCopyPosition(pos),
    contract: Number(pos.contract) || 0,
    openedAt, lastPrice: Number(pos.price_current) || 0, lastProfit: Number(pos.profit) || 0,
    sourceTicket: traderTicketFromComment(pos.comment),
  })
  const tr = tradeTrackers.get(key)
  void persistTracker(tr).then(() => saveSourceTicket(tr))
}

function trackUpdate(accountId, pos) {
  const tr = tradeTrackers.get(trackerKey(accountId, pos.ticket))
  if (!tr) return { crossed: false, slChanged: false, tpChanged: false }
  // Server qayta ishga tushgan yoki oldin ochilgan nusxa: manba ticketini jonli izohdan to'ldiramiz.
  if (!tr.sourceTicket && (tr.sourceTicket = traderTicketFromComment(pos.comment))) void saveSourceTicket(tr)
  const wasProtected = tr.entry > 0 && tr.sl > 0 && (Number(pos.type) === 0 ? tr.sl >= tr.entry : tr.sl <= tr.entry)
  // Birinchi marta qo'yilgan SL/TP "o'zgartirildi" deb yozilmaydi (yuqoridagi SL/TP qatorida ko'rinadi).
  const hadSl = tr.sl > 0
  const hadTp = tr.tp > 0
  const newSl = Number(pos.sl) || 0
  const newTp = Number(pos.tp) || 0
  let slChanged = false
  let tpChanged = false
  // 0 qiymat = vaqtincha ko'rinmagan: eski SL/TP xabarda saqlanib qoladi (o'chib ketmaydi).
  // fround: bazadan float4 aniqligida qaytgan eski qiymat "o'zgargan" deb hisoblanmaydi.
  if (newSl > 0 && Math.fround(newSl) !== Math.fround(tr.sl)) { tr.sl = newSl; slChanged = true }
  if (newTp > 0 && Math.fround(newTp) !== Math.fround(tr.tp)) { tr.tp = newTp; tpChanged = true }
  const nowProtected = tr.entry > 0 && tr.sl > 0 && (Number(pos.type) === 0 ? tr.sl >= tr.entry : tr.sl <= tr.entry)
  if (!Array.isArray(tr.modHistory)) tr.modHistory = []
  // Qo'lda o'zgartirilgan maydon tarixda alohida ('own') yoziladi.
  if (nowProtected && !wasProtected) tr.modHistory.push({ t: Date.now(), kind: 'xavfsiz', price: tr.sl })
  else if (slChanged && hadSl && !pos.manualSl) tr.modHistory.push({ t: Date.now(), kind: 'sl', price: tr.sl })
  if (tpChanged && hadTp && !pos.manualTp) tr.modHistory.push({ t: Date.now(), kind: 'tp', price: tr.tp })
  while (tr.modHistory.length > 10) tr.modHistory.shift()
  tr.lastPrice = Number(pos.price_current) || tr.lastPrice
  if (Number(pos.contract) > 0) tr.contract = Number(pos.contract)
  tr.lastProfit = Number(pos.profit) || 0
  if (slChanged || tpChanged || (nowProtected && !wasProtected)) void persistTracker(tr)
  return { crossed: nowProtected && !wasProtected, slChanged, tpChanged }
}

// Nusxalovchi SL/TP ni o'zi o'zgartirgan bo'lsa, tarixga bir marta yoziladi. Yangi o'zgarish bo'lsa true.
function markOwnStops(accountId, pos) {
  if (!pos.manualSl && !pos.manualTp) return false
  const tr = tradeTrackers.get(trackerKey(accountId, pos.ticket))
  if (!tr) return false
  if (!Array.isArray(tr.modHistory)) tr.modHistory = []
  const value = `${pos.manualSl ? Number(pos.sl) || 0 : ''}|${pos.manualTp ? Number(pos.tp) || 0 : ''}|${pos.detached ? 1 : 0}`
  if ([...tr.modHistory].reverse().find((h) => h.kind === 'own')?.value === value) return false
  tr.modHistory.push({ t: Date.now(), kind: 'own', value, detached: Boolean(pos.detached) })
  while (tr.modHistory.length > 10) tr.modHistory.shift()
  void persistTracker(tr)
  return true
}

async function notifyOwnStops(account, pos) {
  if (!BOT_TOKEN || !account || await botMuted(account.user_id)) return
  const replyTo = tradeTrackers.get(trackerKey(account.id, pos.ticket))?.openMessageId
  const text = buildOwnStopsText({ symbol: pos.symbol, side: Number(pos.type) === 1 ? 'SELL' : 'BUY', sl: pos.sl, tp: pos.tp, manualSl: pos.manualSl, manualTp: pos.manualTp, detached: pos.detached })
  await enqueueBotSend(() => tgSend('sendMessage', { chat_id: account.user_id, text, ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}) }), 'low')
    .catch((error) => console.error('[bot] SL/TP ogohlantirishi yuborilmadi:', error.message))
}

// Treyder bitimi yopilganmi? null — bu haqda ma'lumot yo'q.
async function traderTradeOpen(sourceTicket) {
  const row = pgPool
    ? (await pgPool.query("SELECT close_time FROM trade_trackers WHERE ticket = $1 AND role = 'trader' LIMIT 1", [sourceTicket])).rows[0]
    : db.prepare("SELECT close_time FROM trade_trackers WHERE ticket = ? AND role = 'trader' LIMIT 1").get(sourceTicket)
  return row ? !row.close_time : null
}

// Nusxa SL/TP bilan yopilganda xabar ostiga izoh. Bir vaqtda yopilsa, treyderniki kelishini biroz kutamiz.
async function copyCloseNote(account, tr, cause) {
  if (account.role !== 'copier' || !['tp', 'sl', 'xavfsiz-sl'].includes(cause)) return ''
  if (tr?.modHistory?.some((h) => h.kind === 'own')) return NOTE_OWN_STOPS
  if (!tr?.sourceTicket) return ''
  const deadline = Date.now() + Number(process.env.COPY_NOTE_WAIT_MS || 8000)
  for (;;) {
    const open = await traderTradeOpen(tr.sourceTicket)
    if (!open) return ''
    if (Date.now() >= deadline) return NOTE_BROKER_GAP
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
}

// Bot skrinshotlari navbat bilan ketadi: bir vaqtda ikkita yuklash floodga uchrab birini yo'qotmasligi uchun.
const botQueue = { high: [], low: [] }
let botQueueBusy = false
// 'high' — ochilish/yopilish xabarlari, 'low' — tahrirlar: tahrirlar ko'payib yopilish xabarini kechiktirmasin.
function enqueueBotSend(fn, priority = 'high') {
  return new Promise((resolve, reject) => {
    botQueue[priority].push({ fn, resolve, reject })
    void drainBotQueue()
  })
}

async function drainBotQueue() {
  if (botQueueBusy) return
  botQueueBusy = true
  while (botQueue.high.length || botQueue.low.length) {
    const job = botQueue.high.shift() ?? botQueue.low.shift()
    try { job.resolve(await job.fn()) } catch (error) { job.reject(error) }
  }
  botQueueBusy = false
}

// Yopilgan bitimlar: kechikkan tahrir yoki yuborish SAVE/XAVFSIZ tugmalarini qaytarib qo'ymasin.
const closedTrades = new Set()
function markTradeClosed(key) {
  closedTrades.add(key)
  if (closedTrades.size > 5000) closedTrades.delete(closedTrades.values().next().value)
}

async function setOpenMessageId(accountId, ticket, messageId) {
  try {
    if (pgPool) await pgPool.query('UPDATE trade_trackers SET open_message_id = $3 WHERE account_id = $1 AND ticket = $2', [accountId, ticket, messageId])
    else db.prepare('UPDATE trade_trackers SET open_message_id = ? WHERE account_id = ? AND ticket = ?').run(messageId, accountId, ticket)
  } catch (error) { console.error('[bot] xabar raqami yozilmadi:', error.message) }
}

// Xabardagi tugmalarni olib tashlaydi. Telegram cheklasa (429) kutib qayta urinadi;
// baribir o'tmasa xabar raqami bazada qoladi va keyingi safar (yoki server ochilganda) o'chiriladi.
async function removeTradeButtons(chatId, messageId, accountId = null, ticket = null) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await tgSend('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } })
      break
    } catch (error) {
      // Tugma allaqachon yo'q yoki xabar o'chirilgan — ish bitgan.
      if (/not modified|not found|can't be edited|blocked by the user|deactivated/i.test(error.message)) break
      if (attempt === 3) {
        console.error('[bot] tugmalar olib tashlanmadi:', error.message)
        return false
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(30000, (Number(error.retryAfter) || 2) * 1000)))
    }
  }
  if (accountId) await setOpenMessageId(accountId, ticket, null)
  return true
}

// Server ochilganda: yopilgan bitimlarda qolib ketgan tugmalarni tozalaydi (oxirgi 7 kun).
async function sweepClosedButtons() {
  try {
    const since = Date.now() - 7 * 86400000
    const rows = pgPool
      ? (await pgPool.query('SELECT account_id, ticket, user_id, open_message_id FROM trade_trackers WHERE open_message_id IS NOT NULL AND closed_notified_at > $1', [since])).rows
      : db.prepare('SELECT account_id, ticket, user_id, open_message_id FROM trade_trackers WHERE open_message_id IS NOT NULL AND closed_notified_at > ?').all(since)
    for (const row of rows) {
      if (row.user_id) await removeTradeButtons(row.user_id, Number(row.open_message_id), row.account_id, Number(row.ticket))
    }
  } catch (error) { console.error('[bot] eski tugmalar tozalanmadi:', error.message) }
}

async function sendPhotoQueued(chatId, buffer, caption, keyboard, replyTo, parseMode, priority = 'high') {
  return enqueueBotSend(async () => {
    try {
      return await tgSendPhotoFile(chatId, buffer, caption, keyboard, replyTo, parseMode)
    } catch (error) {
      const waitMs = Math.min(15000, (Number(error?.retryAfter) || 3) * 1000)
      await new Promise((resolve) => setTimeout(resolve, waitMs))
      return await tgSendPhotoFile(chatId, buffer, caption, keyboard, replyTo, parseMode)
    }
  }, priority)
}

async function tgSendPhotoFile(chatId, buffer, caption, keyboard, replyTo = null, parseMode = null) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('caption', clipCaption(caption))
  if (keyboard) form.append('reply_markup', JSON.stringify(keyboard))
  const mode = parseMode
  if (mode) form.append('parse_mode', mode)
  if (replyTo) form.append('reply_parameters', JSON.stringify({ message_id: replyTo }))
  form.append('photo', new Blob([buffer], { type: 'image/png' }), 'chart.png')
  const response = await telegramFetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, { method: 'POST', body: form })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    const err = new Error(`Telegram sendPhoto: ${data.description ?? response.status}`)
    err.retryAfter = data.parameters?.retry_after
    throw err
  }
  return data.result
}

// Bitimning MT5-uslubidagi rasmini tayyorlaydi; bo'lmasa QuickChart URLiga qaytadi (edit uchun).
function mt5ChartBuffer(trade, candles) {
  try { return renderMt5Chart(trade, candles) } catch { return null }
}

// Kanalga botdagi xabarning o'zi ketadi (grafik + matn), faqat boshqaruv tugmalarisiz.
async function channelSend(chatId, msg, replyTo) {
  const reply = replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}
  const parse = msg.parseMode ? { parse_mode: msg.parseMode } : {}
  if (msg.buf) {
    try { return (await sendPhotoQueued(chatId, msg.buf, msg.caption, null, replyTo, msg.parseMode))?.message_id ?? null }
    catch (error) { console.error('[kanal] skrinshot yuborilmadi:', error.message) }
  }
  try {
    return (await enqueueBotSend(() => tgSend('sendPhoto', { chat_id: chatId, photo: buildChartUrl(msg.trade, msg.candles), caption: clipCaption(msg.caption), ...parse, ...reply })))?.message_id ?? null
  } catch {
    return (await enqueueBotSend(() => tgSend('sendMessage', { chat_id: chatId, text: msg.caption, disable_web_page_preview: true, ...parse, ...reply })))?.message_id ?? null
  }
}

async function channelEdit(chatId, messageId, msg) {
  if (msg.buf) return enqueueBotSend(() => tgEditPhotoFile(chatId, messageId, msg.buf, msg.caption, null), 'low')
  return enqueueBotSend(() => tgSend('editMessageMedia', {
    chat_id: chatId, message_id: messageId,
    media: { type: 'photo', media: buildChartUrl(msg.trade, msg.candles), caption: clipCaption(msg.caption) },
  }), 'low')
}

function openMessage(account, pos, candles, theme, tz) {
  const side = Number(pos.type) === 1 ? 'SELL' : 'BUY'
  const trade = {
    symbol: pos.symbol, side, volume: pos.volume, entry: pos.price_open,
    current: pos.price_current, sl: pos.sl, tp: pos.tp, profit: pos.profit, state: 'open', theme,
    openTime: pos.time, contract: contractFor(pos, pos.symbol), currency: account.currency, tz,
  }
  const openedAtMs = openedAtOf(pos)
  const contract = contractFor(pos, pos.symbol)
  const caption = buildOpenCaption({
    symbol: pos.symbol, side, volume: pos.volume, entry: pos.price_open,
    sl: pos.sl, tp: pos.tp, openedAtMs, isCopy: isCopyPosition(pos),
    tpExpProfit: expectedAt(Number(pos.price_open) || 0, Number(pos.tp) || 0, side, pos.volume, contract),
    slExpLoss: -expectedAt(Number(pos.price_open) || 0, Number(pos.sl) || 0, side, pos.volume, contract),
    origin: originEmojiFor(account, pos),
    late: pos.late,
    tz,
  })
  return { caption, trade, candles, buf: mt5ChartBuffer(trade, candles) }
}

async function sendTradeWidget(account, pos, candles, theme) {
  if (await botMuted(account.user_id)) return null
  const { caption, trade, buf } = openMessage(account, pos, candles, theme, await userTz(account.user_id))
  const keyboard = tradeKeyboard(account.id, account.role)
  if (buf) {
    try {
      const sent = await sendPhotoQueued(account.user_id, buf, caption, keyboard, null)
      return sent?.message_id ?? null
    } catch (error) { console.error('[bot] ochilish skrinshoti yuborilmadi:', error.message) }
  }
  try {
    const photo = buildChartUrl(trade, candles)
    const sent = await tgSend('sendPhoto', { chat_id: account.user_id, photo, caption: clipCaption(caption), reply_markup: keyboard })
    return sent?.message_id ?? null
  } catch {
    try {
      const sent = await tgSend('sendMessage', { chat_id: account.user_id, text: caption, reply_markup: keyboard, disable_web_page_preview: true })
      return sent?.message_id ?? null
    } catch { return null }
  }
}

const closeInFlight = new Set()
async function notifyClosedTrade(account, info, candlesMap) {
  if (!account) return
  const key = trackerKey(account.id, info.ticket)
  // Birinchi kirgan raqobatchi shu yerda egallaydi — parallel takrorlar (turli oqimlardan) to'siladi.
  if (closeInFlight.has(key)) return
  closeInFlight.add(key)
  try {
  // Ochilish yozuvi va tugmalar: xotiradan shu yerda olinadi, tugmalar darhol o'chiriladi.
  markTradeClosed(key)
  const tr = tradeTrackers.get(key)
  tradeTrackers.delete(key)
  if (tr?.openMessageId) void removeTradeButtons(account.user_id, tr.openMessageId, account.id, info.ticket)
  // Yopilish vaqti — o'zimiz ko'rgan payt (broker soati ishlatilmaydi).
  const closedAt = Number(info.closedAt) > 0 ? Number(info.closedAt) : Date.now()
  // Tarix har doim saqlanadi — dedupe xabarni bloklasa ham yozuv qoladi.
  await recordCloseInfo(account.id, info.ticket, info.closePrice, Math.round(closedAt / 1000), info.reason, info.profit)
  if (Date.now() - (notifiedCloses.get(key) || 0) < 3600000) return
  notifiedCloses.set(key, Date.now())
  const dbNotifiedAt = await getClosedNotifiedAt(account.id, info.ticket)
  if (dbNotifiedAt && Date.now() - dbNotifiedAt < 3600000) return
  await markClosedNotified(account.id, info.ticket, Date.now())
  for (const [k, v] of notifiedCloses) if (Date.now() - v > 3600000) notifiedCloses.delete(k)
  const muted = await botMuted(account.user_id)
  const toChannel = account.role === 'trader' && !tr?.isCopy && !isCopyPosition(info)
  if (muted && !toChannel) return
  const replyTo = tr?.openMessageId ?? null
  const side = Number(info.type ?? tr?.type ?? 0) === 1 ? 'SELL' : 'BUY'
  const entry = Number(info.openPrice) || tr?.entry || 0
  const closePrice = Number(info.closePrice) || tr?.lastPrice || 0
  const profit = Number(info.profit) || 0
  const openedAt = tradeOpenedAt(info, tr?.openedAt, closedAt)
  const sl = Number(info.sl) || tr?.sl || 0
  const tp = Number(info.tp) || tr?.tp || 0
  const tradeSymbol = info.symbol || tr?.symbol || ''
  // Deal sababi (TP/SL) eng ishonchli. Narx tekshiruvi: qaysi daraja yaqinroq bo'lsa, o'sha.
  // (SL/TP juda yaqin bo'lganda ikkalasi ham "tegdi" bo'lib, TP birinchi tekshirilsa noto'g'ri chiqardi.)
  const reason = String(info.reason || '').toLowerCase()
  const tpTol = tp > 0 ? tp * 0.002 : 0
  const slTol = sl > 0 ? sl * 0.002 : 0
  const tpPriceHit = tp > 0 && (side === 'BUY' ? closePrice >= tp - tpTol : closePrice <= tp + tpTol)
  const slPriceHit = sl > 0 && (side === 'BUY' ? closePrice <= sl + slTol : closePrice >= sl - slTol)
  let tpHit = reason.includes('[tp]') || reason.includes('take profit')
  let slHit = reason.includes('[sl]') || reason.includes('stop loss')
  if (!tpHit && !slHit) {
    if (tpPriceHit && slPriceHit) {
      const tpDist = Math.abs(closePrice - tp)
      const slDist = Math.abs(closePrice - sl)
      if (slDist <= tpDist) slHit = true
      else tpHit = true
    } else {
      tpHit = tpPriceHit
      slHit = slPriceHit
    }
  }
  const breakevenMoved = Boolean(tr && tr.initialSl !== tr.sl && (side === 'BUY' ? tr.sl >= entry : tr.sl <= entry))
  const saveAt = saveMarks.get(account.id) || 0
  const isSaveClose = saveAt > 0 && closedAt - saveAt >= 0 && closedAt - saveAt < 120000
  // O'z SL/TP si sabab ochiq qolgan nusxa treyder yopishi bilan yopilmaydi.
  const traderClosedRecently = account.role === 'copier' && !tr?.modHistory?.some((h) => h.kind === 'own' && h.detached) && recentCloses.some(
    (item) => item.role === 'trader' && item.symbol === tradeSymbol && item.side === side && closedAt - item.closedAt >= 0 && closedAt - item.closedAt < 180000,
  )
  let cause = 'manual'
  if (tpHit) cause = 'tp'
  else if (slHit && breakevenMoved) cause = 'xavfsiz-sl'
  else if (slHit) cause = 'sl'
  else if (isSaveClose) cause = 'save'
  else if (traderClosedRecently) cause = 'trader'
  recentCloses.push({ symbol: tradeSymbol, side, closedAt, role: account.role })
  while (recentCloses.length && closedAt - recentCloses[0].closedAt > 600000) recentCloses.shift()
  const contract = contractFor(info.contract ? info : tr, tradeSymbol)
  const tz = await userTz(account.user_id)
  const origin = account.role === 'copier' && (cause === 'manual' || cause === 'save') ? '🙋' : originEmojiFor(account, info, tr)
  const note = await copyCloseNote(account, tr, cause).catch((error) => { console.error('[bot] izoh:', error.message); return '' })
  const body = cause === 'save'
    ? buildSaveCaption({ kind: 'save', symbol: tradeSymbol, side, price: closePrice, money: profit, isCopy: account.role === 'copier', origin })
    : buildCloseCaption({
      symbol: tradeSymbol, side, volume: info.volume ?? tr?.volume ?? 0,
      entry, closePrice, profit, openedAtMs: openedAt, closedAtMs: closedAt, cause,
      isCopy: account.role === 'copier',
      tp, sl,
      tpExpProfit: expectedAt(entry, tp, side, info.volume ?? tr?.volume ?? 0, contract),
      slExpLoss: -expectedAt(entry, sl, side, info.volume ?? tr?.volume ?? 0, contract),
      origin,
      tz,
    })
  const caption = note ? `${body}\n\n${note}` : body
  const trade = {
    symbol: info.symbol || tr?.symbol || '', side, volume: info.volume ?? tr?.volume ?? 0,
    entry, current: closePrice, sl, tp, profit, state: 'closed', theme: await chartThemeFor(account.id),
    openTime: Number(info.openTime) || Math.floor((tr?.openedAt || 0) / 1000), contract, currency: account.currency, tz,
  }
  const buf = mt5ChartBuffer(trade, botCandles(account.id, candlesMap, trade.symbol))
  if (toChannel) void channels.publish(account.user_id, 'close', { accountId: account.id, ticket: info.ticket }, { caption, trade, candles: botCandles(account.id, candlesMap, trade.symbol), buf, parseMode: 'HTML' })
  if (muted) return
  if (buf) {
    try { await sendPhotoQueued(account.user_id, buf, caption, null, replyTo, 'HTML'); return } catch (error) { console.error('[bot] yopilish skrinshoti yuborilmadi:', error.message) }
  }
  try {
    const photo = buildChartUrl(trade, botCandles(account.id, candlesMap, trade.symbol))
    await tgSend('sendPhoto', { chat_id: account.user_id, photo, caption: clipCaption(caption), parse_mode: 'HTML', ...(replyTo ? { reply_parameters: { message_id: replyTo } } : {}) })
  } catch {
    await tgSend('sendMessage', { chat_id: account.user_id, text: caption, parse_mode: 'HTML', disable_web_page_preview: true, ...(replyTo ? { reply_parameters: { message_id: replyTo } } : {}) }).catch(() => {})
  }
  } finally {
    closeInFlight.delete(key)
  }
}

async function tgEditPhotoFile(chatId, messageId, buffer, caption, keyboard) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('message_id', String(messageId))
  form.append('media', JSON.stringify({ type: 'photo', media: 'attach://chart.png', caption: clipCaption(caption) }))
  if (keyboard) form.append('reply_markup', JSON.stringify(keyboard))
  form.append('chart.png', new Blob([buffer], { type: 'image/png' }), 'chart.png')
  const response = await telegramFetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageMedia`, { method: 'POST', body: form })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    const err = new Error(`Telegram editMessageMedia: ${data.description ?? response.status}`)
    err.retryAfter = data.parameters?.retry_after
    throw err
  }
  return data.result
}

// SL/TP o'zgarishi: yangi xabar ketmaydi — OCHILISH xabarining o'zi tahrirlanadi.
// Pastda "O'zgartirildi" qatori vaqt bilan chiqadi. Anchor bo'lmasa (baseline) alohida xabar ketadi.
async function notifyModify(account, pos, candlesMap, kind) {
  if (!account) return
  const key = trackerKey(account.id, pos.ticket)
  if (closedTrades.has(key)) return
  const muted = await botMuted(account.user_id)
  const toChannel = account.role === 'trader' && !isCopyPosition(pos)
  if (muted && !toChannel) return
  const tr = tradeTrackers.get(trackerKey(account.id, pos.ticket))
  if (!tr?.openMessageId && tr?.openSendPromise) {
    try { await Promise.race([tr.openSendPromise, new Promise((resolve) => setTimeout(resolve, 10000))]) } catch {}
  }
  const editId = tr?.openMessageId ?? null
  const side = Number(pos.type) === 1 ? 'SELL' : 'BUY'
  const changedAtMs = Date.now()
  const changeHistory = tr?.modHistory ?? []
  const tz = await userTz(account.user_id)
  const contract = contractFor(pos, pos.symbol)
  const entry = Number(pos.price_open) || 0
  const effSl = Number(pos.sl) > 0 ? Number(pos.sl) : (tr?.sl || 0)
  const effTp = Number(pos.tp) > 0 ? Number(pos.tp) : (tr?.tp || 0)
  const caption = buildOpenCaption({
    symbol: pos.symbol, side, volume: pos.volume, entry: pos.price_open,
    sl: effSl, tp: effTp, openedAtMs: tr?.openedAt ?? openedAtOf(pos),
    isCopy: isCopyPosition(pos),
    tpExpProfit: expectedAt(entry, effTp, side, pos.volume, contract),
    slExpLoss: -expectedAt(entry, effSl, side, pos.volume, contract),
    origin: originEmojiFor(account, pos, tr),
    changeHistory,
    late: pos.late,
    tz,
  })
  const trade = {
    symbol: pos.symbol, side, volume: pos.volume, entry,
    current: pos.price_current, sl: effSl, tp: effTp, profit: pos.profit, state: 'open', theme: await chartThemeFor(account.id),
    openTime: pos.time, contract, currency: account.currency, tz,
  }
  const buf = mt5ChartBuffer(trade, botCandles(account.id, candlesMap, pos.symbol))
  if (toChannel) {
    const msg = { caption, trade, candles: botCandles(account.id, candlesMap, pos.symbol), buf }
    const note = buildSlChangeCaption({ symbol: pos.symbol, side, sl: pos.sl, tp: pos.tp, kind, changedAtMs, origin: originEmojiFor(account, pos, tr), tz })
    void channels.publish(account.user_id, 'edit', { accountId: account.id, ticket: pos.ticket }, msg, { ...msg, caption: note })
  }
  if (muted) return
  const keyboard = tradeKeyboard(account.id, account.role)
  if (editId) {
    const attemptEdit = async () => {
      // Navbatda turganda bitim yopilgan bo'lsa, tahrir qilinmaydi.
      const edit = (fn) => enqueueBotSend(() => (closedTrades.has(key) ? null : fn()), 'low')
      if (buf) {
        await edit(() => tgEditPhotoFile(account.user_id, editId, buf, caption, keyboard))
      } else {
        const photo = buildChartUrl(trade, botCandles(account.id, candlesMap, pos.symbol))
        await edit(() => tgSend('editMessageMedia', {
          chat_id: account.user_id, message_id: editId,
          media: { type: 'photo', media: photo, caption: clipCaption(caption) },
          reply_markup: keyboard,
        }))
      }
      // Tahrir ketayotganda yopilgan bo'lsa, qaytgan tugmalar yana olib tashlanadi.
      if (closedTrades.has(key)) await removeTradeButtons(account.user_id, editId)
    }
    try {
      await attemptEdit()
      return
    } catch (error) {
      console.error('[bot] xabar tahriri o‘tmadi, qayta urinamiz:', error.message)
      await new Promise((resolve) => setTimeout(resolve, 2000))
      try {
        await attemptEdit()
        return
      } catch (retryError) {
        console.error('[bot] xabar tahriri yana o‘tmadi, yangi xabar yuboramiz:', retryError.message)
      }
    }
  }
  if (closedTrades.has(key)) return
  const slCaption = buildSlChangeCaption({
    symbol: pos.symbol, side, sl: pos.sl, tp: pos.tp, kind, changedAtMs,
    origin: originEmojiFor(account, pos, tr), tz,
  })
  // Yangi xabar tugmalarni oladi: eskisidan olib tashlanadi; bitim shu orada yopilsa — yangisidan ham.
  const moveButtons = async (messageId) => {
    if (!messageId) return
    if (editId) await removeTradeButtons(account.user_id, editId)
    if (tr) { tr.openMessageId = messageId; await persistTracker(tr) }
    if (closedTrades.has(key)) {
      await setOpenMessageId(account.id, pos.ticket, messageId)
      await removeTradeButtons(account.user_id, messageId, account.id, pos.ticket)
    }
  }
  if (buf) {
    try {
      const sent = await sendPhotoQueued(account.user_id, buf, slCaption, keyboard, null, null, 'low')
      await moveButtons(sent?.message_id)
      return
    } catch (error) { console.error('[bot] SL skrinshoti yuborilmadi:', error.message) }
  }
  try {
    const photo = buildChartUrl(trade, botCandles(account.id, candlesMap, pos.symbol))
    const sent = await tgSend('sendPhoto', { chat_id: account.user_id, photo, caption: clipCaption(slCaption), reply_markup: keyboard })
    await moveButtons(sent?.message_id)
  } catch {
    const sentText = await tgSend('sendMessage', { chat_id: account.user_id, text: slCaption, reply_markup: keyboard, disable_web_page_preview: true }).catch(() => null)
    await moveButtons(sentText?.message_id)
  }
}

const openInFlight = new Set()
async function notifyNewPositions(accountId, positions, candlesMap = {}) {
  if (!BOT_TOKEN || !positions.length) return
  try {
    const account = await getAccountBasic(accountId)
    if (!account) return
    const theme = await chartThemeFor(accountId)
    for (const pos of positions) {
      const okey = trackerKey(accountId, pos.ticket)
      if (openInFlight.has(okey)) continue
      const lastTry = openAttempted.get(okey) || 0
      // 1 soat ichida ochilish xabari allaqachon yuborilgan/urinilgan bo'lsa — takrorlama.
      if (Date.now() - lastTry < 3600000) continue
      openInFlight.add(okey)
      openAttempted.set(okey, Date.now())
      // Treyderning o'z bitimi uning kanallariga ham ketadi (nusxa bitimlar emas).
      if (account.role === 'trader' && !isCopyPosition(pos)) {
        void channels.publish(account.user_id, 'open', { accountId, ticket: pos.ticket }, openMessage(account, pos, botCandles(account.id, candlesMap, pos.symbol), theme, await userTz(account.user_id)))
      }
      try {
      const tr0 = tradeTrackers.get(trackerKey(accountId, pos.ticket))
      const sendPromise = sendTradeWidget(account, pos, botCandles(account.id, candlesMap, pos.symbol), theme).catch((error) => { console.error('[bot] vijdet yuborilmadi:', error.message); return null })
      if (tr0) tr0.openSendPromise = sendPromise
      const sentId = await sendPromise
      if (sentId) {
        const tr = tradeTrackers.get(trackerKey(accountId, pos.ticket))
        if (tr) tr.openMessageId = sentId
        if (tr) void persistTracker(tr)
        // Ochilish xabari ketguncha bitim yopilib ulgurgan bo'lsa, tugmalar darhol olinadi.
        if (closedTrades.has(okey)) {
          await setOpenMessageId(accountId, pos.ticket, sentId)
          await removeTradeButtons(account.user_id, sentId, accountId, pos.ticket)
        }
      } else {
        // Yuborib bo'lmadi: keyingi postlarda ham spam qilmaymiz — 1 soatga belgilab qo'yamiz.
        openAttempted.set(okey, Date.now())
      }
      } finally {
        openInFlight.delete(okey)
      }
    }
  } catch (error) {
    console.error('[bot] notify xato:', error.message)
  }
}

const APP_PUBLIC_URL = process.env.APP_PUBLIC_URL || 'https://liderfx-copytrade-backend.onrender.com/?v=20261218chart1'
let botOffset = 0
let botPollFailLogAt = 0

async function answerCallback(id, text, alert = false) {
  await tgSend('answerCallbackQuery', { callback_query_id: id, text, show_alert: alert }).catch(() => {})
}

async function handleBotCallback(query) {
  const review = parseReviewCallback(query.data)
  if (review) return reviewProof(query, review)
  const parsed = parseCommandCallback(query.data)
  const userId = query.from?.id
  if (!parsed) return answerCallback(query.id, 'Noma’lum buyruq')
  const account = userId ? await findAccountForUser(parsed.accountId, userId) : null
  if (!account) return answerCallback(query.id, 'Hisob topilmadi', true)
  // Yopilgan bitimning xabaridagi tugma boshqa ochiq bitimlarni yopib yubormasin.
  const messageId = query.message?.message_id
  if (messageId) {
    const closed = pgPool
      ? (await pgPool.query('SELECT ticket FROM trade_trackers WHERE account_id = $1 AND open_message_id = $2 AND closed_notified_at IS NOT NULL', [account.id, messageId])).rows[0]
      : db.prepare('SELECT ticket FROM trade_trackers WHERE account_id = ? AND open_message_id = ? AND closed_notified_at IS NOT NULL').get(account.id, messageId)
    if (closed) {
      void removeTradeButtons(userId, messageId, account.id, Number(closed.ticket))
      return answerCallback(query.id, '⚠️ Bu bitim allaqachon yopilgan', true)
    }
  }
  const type = commandTypeForAction(parsed.action)
  if (type === 'breakeven' && account.role !== 'trader') {
    return answerCallback(query.id, 'XAVFSIZ faqat treyder uchun', true)
  }
  const posMap = await getPositionsMap([account.id])
  const prow = posMap.get(account.id)
  const openCount = prow ? parsePositionsJson(prow.positions).length : 0
  if (!openCount) {
    if (messageId) void removeTradeButtons(userId, messageId)
    return answerCallback(query.id, '⚠️ Bitim allaqachon yopilgan', true)
  }
  await createCommand(account.id, userId, type)
  return answerCallback(query.id, type === 'close_all' ? '✅ Yopish buyrug’i yuborildi' : '✅ XAVFSIZ buyrug’i yuborildi')
}

async function handleBotMessage(message) {
  const text = String(message.text ?? '').trim()
  const isStart = text.startsWith('/start')
  if (!isStart && !text.startsWith('/help')) return
  const body = isStart
    ? '👋 CopyLider botiga xush kelibsiz!\n\nTreyder bitim ochganda shu yerga grafik-vijdet keladi: ochilish narxi, SL va TP chiziqlari bilan. Tugmalar orqali bitimlarni yopishingiz (SAVE) yoki SLni foydaga ko‘tarishingiz (XAVFSIZ, faqat treyder) mumkin.'
    : 'Yordam: bitim xabaridagi 💾 SAVE — ochiq bitimlarni yopadi, 🛡️ XAVFSIZ — SLni ochilish narxidan tepaga ko‘taradi (faqat treyder). To‘liq boshqaruv — Mini App Portfel bo‘limida.'
  await tgSend('sendMessage', {
    chat_id: message.chat.id,
    text: body,
    reply_markup: { inline_keyboard: [[{ text: '📱 CopyTrade ni ochish', web_app: { url: APP_PUBLIC_URL } }]] },
  }).catch(() => {})
}

// Bot kanalga admin qilinganda o'sha kanal qo'shgan odamga o'zi ulanadi (yopiq kanallar ham).
async function handleChatMember({ chat, from, new_chat_member: member }) {
  if (chat?.type !== 'channel') return
  if (member.status === 'left' || member.status === 'kicked') return channels.removeChat(chat.id)
  if (!botCanPost(member)) return
  const result = await channels.link(from.id, String(chat.id))
  const text = result.ok ? `📣 «${result.title}» kanali ulandi. Treyder hisobingizdagi bitimlar botdagidek (grafik, lot, foyda/zarar bilan) shu kanalga yuboriladi. O‘chirish: Mini App → Profil → Kanallarim.` : result.error
  await tgSend('sendMessage', { chat_id: from.id, text }).catch(() => {})
}

async function handleBotUpdate(update) {
  if (update.my_chat_member) return handleChatMember(update.my_chat_member)
  if (update.callback_query) return handleBotCallback(update.callback_query)
  if (update.message) return handleBotMessage(update.message)
  return undefined
}

async function botPollLoop() {
  while (true) {
    try {
      const updates = await tgSend('getUpdates', { offset: botOffset, timeout: 25, allowed_updates: ['callback_query', 'message', 'my_chat_member'] }, 40000)
      for (const update of updates ?? []) {
        botOffset = update.update_id + 1
        await handleBotUpdate(update).catch((error) => console.error('[bot] update xato:', error.message))
      }
    } catch (error) {
      if (Date.now() - botPollFailLogAt > 60000) {
        botPollFailLogAt = Date.now()
        console.error('[bot] polling xato:', error.message)
      }
      await new Promise((resolve) => setTimeout(resolve, 5000))
    }
  }
}

if (BOT_TOKEN && process.env.BOT_POLLING !== 'false') {
  tgSend('deleteWebhook', { drop_pending_updates: false }).catch(() => {})
  console.log('Telegram bot polling ishga tushdi')
  void botPollLoop()
  setTimeout(() => void sweepClosedButtons(), 10000).unref()
}

const SUPPORTED_EXCHANGES = new Set(['binance', 'bybit', 'okx', 'forex'])

async function readOnlyForex(rawSymbol) {
  const cleaned = String(rawSymbol ?? '').toUpperCase().trim()
  const compact = cleaned.replace(/[^A-Z0-9]/g, '')
  const parts = cleaned.split(/[-/]/).filter(Boolean)
  let base
  let quote

  if (parts.length >= 2) {
    base = parts[0].replace(/[^A-Z]/g, '')
    quote = parts[1].replace(/[^A-Z]/g, '')
  } else if (compact.length === 6) {
    base = compact.slice(0, 3)
    quote = compact.slice(3)
  } else {
    throw new Error('Forex symbol `EUR-USD`, `EUR/USD` yoki `EURUSD`')
  }

  if (!base || !quote || base === quote) throw new Error('Forex pair noto‘g‘ri')
  const outputSymbol = `${base}-${quote}`

  if (base === 'XAU' || quote === 'XAU') {
    // Frankfurter/open.er-api metalni bermaydi; gold-api XAU/USD current (24h tarixsiz).
    const source = 'https://api.gold-api.com/price/XAU'
    const response = await fetch(source, { signal: AbortSignal.timeout(15000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(`Upstream ${response.status}`)
    const xauUsd = Number(data.price)
    if (!Number.isFinite(xauUsd) || xauUsd <= 0) throw new Error('XAU/USD narx topilmadi')
    const price = base === 'XAU' ? xauUsd : 1 / xauUsd
    return {
      ok: true, exchange: 'forex', symbol: outputSymbol, price,
      changePct24h: 0, volume24h: null, source, fetchedAt: new Date().toISOString(), readOnly: true,
    }
  }

  const query = `from=${encodeURIComponent(base)}&to=${encodeURIComponent(quote)}`
  const source = `https://api.frankfurter.app/latest?${query}`
  const response = await fetch(source, { signal: AbortSignal.timeout(15000) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`Upstream ${response.status}`)

  const price = Number(data.rates?.[quote])
  if (!Number.isFinite(price) || price <= 0) throw new Error('Forex narx topilmadi')

  // Kechagi/oxirgi bank kuni narxi bilan 24h o'zgarish; volume Forex'da null.
  const latestDate = data.date ?? new Date().toISOString().slice(0, 10)
  const prevDate = new Date(`${latestDate}T00:00:00Z`)
  prevDate.setUTCDate(prevDate.getUTCDate() - 1)
  const prevUrl = `https://api.frankfurter.app/${prevDate.toISOString().slice(0, 10)}?${query}`
  const prevResponse = await fetch(prevUrl, { signal: AbortSignal.timeout(15000) }).catch(() => null)
  const prevData = prevResponse?.ok ? await prevResponse.json().catch(() => ({})) : {}
  const prevPrice = Number(prevData?.rates?.[quote])
  const changePct24h = Number.isFinite(prevPrice) && prevPrice > 0 ? +(((price - prevPrice) / prevPrice) * 100).toFixed(4) : 0

  return {
    ok: true, exchange: 'forex', symbol: outputSymbol, price, changePct24h,
    volume24h: null, source, fetchedAt: new Date().toISOString(), readOnly: true,
  }
}

async function readOnlyMarket(exchange, rawSymbol) {
  if (exchange === 'forex') return readOnlyForex(rawSymbol)
  const symbol = String(rawSymbol ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '')
  if (!symbol) throw new Error('Symbol kerak')

  let upstream
  let headers = {}

  if (exchange === 'binance') {
    upstream = `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol.replace(/-/g, ''))}`
  } else if (exchange === 'bybit') {
    upstream = `https://api.bybit.com/v5/market/tickers?category=spot&symbol=${encodeURIComponent(symbol.replace(/-/g, ''))}`
  } else if (exchange === 'okx') {
    upstream = `https://www.okx.com/api/v5/market/ticker?instId=${encodeURIComponent(symbol.includes('-') ? symbol : symbol.replace(/(USDT|USDC|BTC|ETH)$/i, '-$1'))}`
    headers = { 'User-Agent': 'CopyTrade-MiniApp' }
  } else {
    throw new Error('Exchange qo‘llab-quvvatlanmaydi')
  }

  const response = await fetch(upstream, { headers, signal: AbortSignal.timeout(15000) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`Upstream ${response.status}`)

  const outputSymbol = symbol.includes('-') ? symbol : symbol.replace(/(USDT|USDC|BTC|ETH)$/i, '-$1')
  let price
  let changePct24h
  let volume24h

  if (exchange === 'binance') {
    price = Number(data.lastPrice)
    changePct24h = Number(data.priceChangePercent)
    volume24h = Number(data.quoteVolume ?? data.volume)
  } else if (exchange === 'bybit') {
    const item = data.result?.list?.[0] ?? {}
    price = Number(item.lastPrice)
    changePct24h = Number(item.price24hPcnt) * 100
    volume24h = Number(item.turnover24h ?? item.volume24h)
  } else {
    const item = data.data?.[0] ?? {}
    price = Number(item.last)
    const open = Number(item.open24h)
    changePct24h = open ? ((price - open) / open) * 100 : 0
    volume24h = Number(item.volCcy24h ?? item.vol24h)
  }

  if (!Number.isFinite(price)) throw new Error('Upstream narx topilmadi')

  return {
    ok: true,
    exchange,
    symbol: outputSymbol,
    price,
    changePct24h: Number.isFinite(changePct24h) ? +changePct24h.toFixed(4) : 0,
    volume24h: Number.isFinite(volume24h) ? volume24h : null,
    source: upstream,
    fetchedAt: new Date().toISOString(),
    readOnly: true,
  }
}

const server = http.createServer(async (req, res) => {
  cors(req, res)
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  try {
    const url = new URL(req.url, `http://localhost:${PORT}`)

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return send(res, 200, { ok: true })
    }

    // Windows to'plami: Netlify'ga bog'liq bo'lmasin.
    const DOWNLOADS = {
      '/downloads/liderfx-mt5-windows.zip': 'liderfx-mt5-windows.zip',
      '/liderfx-mt5-windows.zip': 'liderfx-mt5-windows.zip',
      '/downloads/LiderFX-ornatish.bat': 'LiderFX-ornatish.bat',
    }
    if (req.method === 'GET' && DOWNLOADS[url.pathname]) {
      const name = DOWNLOADS[url.pathname]
      const file = join(process.cwd(), 'downloads', name)
      try {
        const info = statSync(file)
        res.writeHead(200, {
          'Content-Type': name.endsWith('.bat') ? 'application/octet-stream' : 'application/zip',
          'Content-Length': info.size,
          'Content-Disposition': `attachment; filename="${name}"`,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
        })
        createReadStream(file).pipe(res)
        return
      } catch {
        return send(res, 404, { ok: false, error: 'Fayl topilmadi' })
      }
    }

    // Mini App statik fayllari (Render backend o'zi ham sayt bo'lib xizmat qiladi).
    // Netlify ishlamay qolsa ham telefon ochadigan manzil bo'lib turadi.
    if ((req.method === 'GET' || req.method === 'HEAD') && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/downloads/')) {
      const DIST = join(process.cwd(), 'dist')
      const MIME = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.ico': 'image/x-icon',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
      }
      const extOf = (value) => {
        const base = value.split('/').pop() || ''
        const dot = base.lastIndexOf('.')
        return dot >= 0 ? base.slice(dot).toLowerCase() : ''
      }
      const safeJoin = (relative) => {
        const full = join(DIST, relative)
        return full.startsWith(DIST) ? full : null
      }
      let file = safeJoin(url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, ''))
      let known = false
      if (file) {
        try { known = statSync(file).isFile() } catch { known = false }
      }
      if (!known && !extOf(url.pathname)) {
        // SPA route: index.html qaytaramiz.
        file = safeJoin('index.html')
        known = file ? (() => { try { return statSync(file).isFile() } catch { return false } })() : false
      }
      if (!known && url.pathname.startsWith('/assets/')) {
        // Telefonda keshlangan eski index.html oldingi deploydagi assetni so'raydi va Renderda u yo'q.
        // 401/HTML qaytarsak sahifa qora ekranga tushadi. O'rniga kichkina JS-shim: sahifa yangi versiyani yuklaydi.
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end("(function(){try{var k='lf-asset-reload';var t=Number(sessionStorage.getItem(k)||0);if(Date.now()-t>15000){sessionStorage.setItem(k,String(Date.now()));location.replace('/');}}catch(e){}})();")
      }
      if (!known && extOf(url.pathname)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end('Not found')
      }
      if (known && file) {
        const info = statSync(file)
        const ext = extOf(file)
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Content-Length': info.size,
          'Cache-Control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-store',
        })
        if (req.method === 'HEAD') return res.end()
        createReadStream(file).pipe(res)
        return
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/telegram') {
      if (!BOT_TOKEN) return send(res, 503, { ok: false, error: 'BOT_TOKEN sozlanmagan' })
      if (!SESSION_SECRET) return send(res, 503, { ok: false, error: 'SESSION_SECRET sozlanmagan' })

      const { initData, deviceId: rawDevice, platform, tz: rawTz } = await readJson(req)
      if (!initData || typeof initData !== 'string') return send(res, 400, { ok: false, error: 'initData kerak' })

      // Maxfiy data faqat serverda; initDataUnsafe ishonchsiz sifatida ishlatilmaydi.
      if (!isValid(initData, BOT_TOKEN, { expiresIn: INIT_DATA_TTL_SECONDS })) {
        return send(res, 401, { ok: false, error: 'Telegram initData yaroqsiz' })
      }

      const parsed = parse(initData)
      const user = parsed.user
      if (!user?.id) return send(res, 401, { ok: false, error: 'Telegram user topilmadi' })

      const saveUser = upsertUser(
        user.id,
        user.username ?? null,
        user.first_name ?? null,
        user.last_name ?? null,
        user.photo_url ?? null,
        user.language_code ?? null,
      )

      const userAgent = String(req.headers['user-agent'] ?? '')
      const label = deviceLabel(userAgent, platform)
      const deviceId = /^[A-Za-z0-9-]{8,64}$/.test(String(rawDevice ?? ''))
        ? String(rawDevice)
        : crypto.createHash('sha256').update(userAgent).digest('hex').slice(0, 32)
      const [, allowed] = await Promise.all([saveUser, devices.login(user.id, deviceId, label)])
      if (!allowed) {
        return send(res, 403, { ok: false, code: 'device_revoked', error: 'Bu qurilma hisobdan chiqarib tashlangan' })
      }
      const tz = validTz(rawTz)
      if (tz) await saveUserTz(user.id, tz).catch((error) => console.error('[tz]', error.message))
      const session = createSession(user.id, deviceId)
      return send(res, 200, {
        ok: true,
        session,
        user: {
          id: user.id,
          username: user.username ?? null,
          first_name: user.first_name ?? null,
          last_name: user.last_name ?? null,
          photo_url: user.photo_url ?? null,
          language_code: user.language_code ?? null,
        },
      })
    }

    // Read-only marketdata: pullik kalit va order yo'q. Session shart emas.
    if (req.method === 'GET' && url.pathname === '/api/market') {
      return send(res, 200, { ok: true, exchanges: [...SUPPORTED_EXCHANGES], readOnly: true })
    }

    const marketMatch = url.pathname.match(/^\/api\/market\/([a-z]+)\/([A-Za-z0-9_-]+)$/)
    if (req.method === 'GET' && marketMatch) {
      try {
        return send(res, 200, await readOnlyMarket(marketMatch[1], marketMatch[2]))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Marketdata xatosi'
        return send(res, 502, { ok: false, error: message })
      }
    }

    // VPS agent: qaysi MT5 hisoblarni terminalga o'rnatish kerak. Faqat agent token.
    if (req.method === 'GET' && url.pathname === '/api/agent/accounts') {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const accounts = await listAccountsForAgent(auth.userId)
      // Obunasi yo'q pullik treyderlardan yangi bitim ko'chirilmaydi.
      for (const account of accounts.filter((a) => a.role === 'copier')) {
        const owner = (await dbQuery('SELECT user_id FROM mt5_accounts WHERE id = ?', [account.id]))[0]
        account.lockedTraderIds = owner ? await subs.lockedFor(Number(owner.user_id)) : []
      }
      return send(res, 200, { ok: true, accounts, relay: process.env.MT5_RELAY_URL ?? null })
    }

    const agentHistoryMatch = url.pathname.match(/^\/api\/agent\/accounts\/([A-Za-z0-9-]+)\/history$/)
    if (req.method === 'POST' && agentHistoryMatch) {
      const auth = await verifyAgentToken(req)
      const body = await readJson(req)
      if (!(await agentCanAccessAccount(auth, agentHistoryMatch[1]))) return send(res, 403, { ok: false, error: 'Bu hisob sizniki emas' })
      const stats = computeStats(cleanHistory(body.deals))
      if (stats) {
        await dbQuery(`INSERT INTO trader_stats (account_id, stats, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(account_id) DO UPDATE SET stats = excluded.stats, updated_at = excluded.updated_at`,
          [agentHistoryMatch[1], JSON.stringify(stats), new Date().toISOString()])
      }
      return send(res, 200, { ok: true })
    }

    const agentStatusMatch = url.pathname.match(/^\/api\/agent\/accounts\/([A-Za-z0-9-]+)\/status$/)
    if (req.method === 'POST' && agentStatusMatch) {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      const status = String(body.status ?? '')
      if (!['pending', 'deployed', 'error', 'stopped'].includes(status)) return send(res, 400, { ok: false, error: 'status yaroqsiz' })
      const balance = Number.isFinite(Number(body.balance)) ? Number(body.balance) : null
      const currency = typeof body.currency === 'string' && body.currency ? body.currency.slice(0, 8) : null
      if (!(await agentCanAccessAccount(auth, agentStatusMatch[1]))) return send(res, 403, { ok: false, error: 'Bu hisob sizniki emas' })
      const updated = await setAccountStatus(agentStatusMatch[1], status, typeof body.message === 'string' ? body.message.slice(0, 500) : null, balance, currency)
      if (!updated) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      return send(res, 200, { ok: true })
    }

    // Agent: hisobdagi jonli ochiq pozitsiyalar (Portfel kartasi uchun). Faqat agent token.
    const agentPositionsMatch = url.pathname.match(/^\/api\/agent\/accounts\/([A-Za-z0-9-]+)\/positions$/)
    if (req.method === 'POST' && agentPositionsMatch) {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      const positions = cleanPositions(body.positions)
      if (!positions) return send(res, 400, { ok: false, error: 'positions massiv bo‘lishi kerak' })
      const candles = cleanCandles(body.candles)
      const extra = {}
      for (const key of Object.keys(candles)) if (key.includes('|')) { extra[key] = candles[key]; delete candles[key] }
      const closedList = cleanClosed(body.closed)
      // Agent kompyuterining soati noto'g'ri bo'lsa (2 daqiqadan ko'p farq), vaqtlar server soatiga keltiriladi.
      // Ochilish ham, yopilish ham bir xil suriladi — davomiylik o'zgarmaydi.
      const drift = Number(body.sentAt) > 0 ? Date.now() - Number(body.sentAt) : 0
      if (Math.abs(drift) > 120000) {
        for (const pos of positions) if (pos.seenAt > 0) pos.seenAt += drift
        for (const item of closedList) {
          if (item.openedAt > 0) item.openedAt += drift
          if (item.closedAt > 0) item.closedAt += drift
        }
      }
      const numOrNull = (value) => { const n = Number(value); return value != null && Number.isFinite(n) ? n : null }
      if (!(await agentCanAccessAccount(auth, agentPositionsMatch[1]))) return send(res, 403, { ok: false, error: 'Bu hisob sizniki emas' })
      if (Object.keys(extra).length) extraCandles.set(agentPositionsMatch[1], { ...extraCandles.get(agentPositionsMatch[1]), ...extra })
      const previous = await getPositionsMap([agentPositionsMatch[1]])
      const previousRow = previous.get(agentPositionsMatch[1])
      const previousTickets = previousRow ? new Set(parsePositionsJson(previousRow.positions).map((item) => item.ticket)) : null
      // Yopilgan simvol shamlarini saqlab qolamiz: yopilish skrinshotida grafik ko'rinishi uchun.
      let previousCandles = {}
      try { previousCandles = previousRow?.candles ? JSON.parse(previousRow.candles) : {} } catch {}
      const candlesMerged = { ...previousCandles, ...candles }
      const candlesJson = JSON.stringify(candlesMerged)
      const updated = await setAccountPositions(
        agentPositionsMatch[1], positions,
        numOrNull(body.balance), numOrNull(body.equity), numOrNull(body.profit),
        candlesJson,
        numOrNull(body.margin), numOrNull(body.freeMargin), numOrNull(body.marginLevel),
      )
      if (!updated) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      if (body.tradeMode === 'demo' || body.tradeMode === 'live') await setTradeMode(agentPositionsMatch[1], body.tradeMode)
      const accountBasic = await getAccountBasic(agentPositionsMatch[1])
      await hydrateTrackers(accountBasic)
      const closedTickets = new Set(closedList.map((item) => item.ticket))
      // Birinchi yozuv baseline: kuzatuv boshlanadi, xabar ketmaydi. Keyin ochilish/yopilish skrinshotlari.
      if (previousTickets) {
        const fresh = positions.filter((item) => !previousTickets.has(item.ticket))
        for (const pos of fresh) trackOpen(accountBasic, pos)
        // Trackerlar DBga yozilmaguncha ochilish xabarini yubormaymiz:
        // server shu oraliqda qayta ishga tushsa, tracker yo'qolib spam bo'lmasin.
        if (fresh.length) {
          for (const pos of fresh) {
            const trk = tradeTrackers.get(trackerKey(agentPositionsMatch[1], pos.ticket))
            if (trk) await persistTracker(trk)
          }
        }
        for (const pos of positions) {
          if (!tradeTrackers.has(trackerKey(agentPositionsMatch[1], pos.ticket))) {
            // O'tgan pozitsiya qiymatlaridan tiklaymiz: shunda joriy postdagi o'zgarish ham aniqlanadi.
            const prevPos = previousRow
              ? parsePositionsJson(previousRow.positions).find((item) => Number(item.ticket) === Number(pos.ticket))
              : null
            trackOpen(accountBasic, prevPos || pos)
          }
          const upd = trackUpdate(agentPositionsMatch[1], pos)
          if (markOwnStops(agentPositionsMatch[1], pos)) void notifyOwnStops(accountBasic, pos)
          if (upd.crossed) {
            const tr = tradeTrackers.get(trackerKey(agentPositionsMatch[1], pos.ticket))
            if (tr && !tr.xavfsizSent) {
              tr.xavfsizSent = true
              void notifyModify(accountBasic, pos, candlesMerged, 'xavfsiz')
            }
          } else if (upd.slChanged || upd.tpChanged) {
            const kind = upd.slChanged && upd.tpChanged ? 'sltp' : upd.slChanged ? 'sl' : 'tp'
            void notifyModify(accountBasic, pos, candlesMerged, kind)
          }
        }
        const nowTickets = new Set(positions.map((item) => item.ticket))
        for (const goneTicket of previousTickets) {
          if (nowTickets.has(goneTicket) || closedTickets.has(goneTicket)) continue
          const goneKey = trackerKey(agentPositionsMatch[1], goneTicket)
          if (!tradeTrackers.has(goneKey)) continue
          // Worker avval pozitsiyani, keyin yopilish ma'lumotini yuboradi (tarixni 4 soniyagacha kutadi):
          // 6s kutamiz — u kelib trackerni olsa, synth kerak emas (bitta xabar chiqadi).
          const goneAt = Date.now()
          setTimeout(() => {
            const tr2 = tradeTrackers.get(goneKey)
            if (!tr2) return
            void notifyClosedTrade(accountBasic, {
              ticket: goneTicket, symbol: tr2.symbol, type: tr2.type, volume: tr2.volume,
              openPrice: tr2.entry, closePrice: tr2.lastPrice, profit: tr2.lastProfit,
              closedAt: goneAt, sl: tr2.sl, tp: tr2.tp,
            }, candlesMerged)
          }, 6000)
        }
        if (fresh.length) void notifyNewPositions(agentPositionsMatch[1], fresh, candlesMerged)
      } else {
        for (const pos of positions) trackOpen(accountBasic, pos)
      }
      for (const closedInfo of closedList) {
        void notifyClosedTrade(accountBasic, closedInfo, candlesMerged)
      }
      return send(res, 200, { ok: true, count: positions.length })
    }

    // Agent: narx farqi sababli ochilmagan nusxa haqida foydalanuvchiga xabar.
    const copyEventMatch = url.pathname.match(/^\/api\/agent\/accounts\/([A-Za-z0-9-]+)\/copy-events$/)
    if (req.method === 'POST' && copyEventMatch) {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      if (!['skipped', 'detached'].includes(body.kind)) return send(res, 400, { ok: false, error: 'kind yaroqsiz' })
      if (!(await agentCanAccessAccount(auth, copyEventMatch[1]))) return send(res, 403, { ok: false, error: 'Bu hisob sizniki emas' })
      const account = await getAccountBasic(copyEventMatch[1])
      if (account && BOT_TOKEN && !(await botMuted(account.user_id))) {
        const symbol = String(body.symbol ?? '').slice(0, 32)
        const side = body.side === 'sell' ? 'SELL' : 'BUY'
        const text = body.kind === 'detached'
          ? buildDetachedText({ symbol, side })
          : buildSkippedText({
            symbol, side, traderPrice: Number(body.traderPrice) || 0, price: Number(body.price) || 0, reason: String(body.reason ?? ''),
          })
        const replyTo = body.kind === 'detached' ? tradeTrackers.get(trackerKey(account.id, Number(body.ticket)))?.openMessageId : null
        void enqueueBotSend(() => tgSend('sendMessage', { chat_id: account.user_id, text, ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}) }))
          .catch((error) => console.error('[bot] nusxa haqida xabar yuborilmadi:', error.message))
      }
      return send(res, 200, { ok: true })
    }

    // Agent: telefondan/botdan kelgan buyruqlar (SAVE / XAVFSIZ). Faqat agent token.
    if (req.method === 'GET' && url.pathname === '/api/agent/commands') {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const commands = await listPendingCommands(20, auth.userId)
      return send(res, 200, { ok: true, commands })
    }

    const agentCommandResultMatch = url.pathname.match(/^\/api\/agent\/commands\/([A-Za-z0-9-]+)\/result$/)
    if (req.method === 'POST' && agentCommandResultMatch) {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      const status = String(body.status ?? '')
      if (!['done', 'failed'].includes(status)) return send(res, 400, { ok: false, error: 'status yaroqsiz' })
      if (auth.userId != null) {
        const crow = pgPool
          ? (await pgPool.query('SELECT user_id FROM mt5_commands WHERE id = $1', [agentCommandResultMatch[1]])).rows[0]
          : db.prepare('SELECT user_id FROM mt5_commands WHERE id = ?').get(agentCommandResultMatch[1])
        if (!crow || Number(crow.user_id) !== Number(auth.userId)) return send(res, 403, { ok: false, error: 'Bu buyruq sizniki emas' })
      }
      const updated = await setCommandResult(agentCommandResultMatch[1], status, typeof body.message === 'string' ? body.message.slice(0, 300) : null)
      if (!updated) return send(res, 404, { ok: false, error: 'Buyruq topilmadi' })
      if (status === 'done' && typeof body.message === 'string' && body.message.includes('ko‘tarilmadi')) {
        const cmdRow = pgPool
          ? (await pgPool.query('SELECT type, user_id FROM mt5_commands WHERE id = $1', [agentCommandResultMatch[1]])).rows[0]
          : db.prepare('SELECT type, user_id FROM mt5_commands WHERE id = ?').get(agentCommandResultMatch[1])
        if (cmdRow?.type === 'breakeven' && cmdRow.user_id) {
          await sendTelegramMessage(cmdRow.user_id, `🛡️ XAVFSIZ: ${body.message}`).catch(() => {})
        }
      }
      return send(res, 200, { ok: true })
    }

    // Agent: kuzatiladigan treyderlarning jonli pozitsiyalari (server orqali nusxa).
    // ?ids=id1,id2 — ruxsat etilganlarigina qaytadi; stale = treyder agenti 30s dan beri jim.
    if (req.method === 'GET' && url.pathname === '/api/agent/trader-positions') {
      const auth = await verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const allowed = await authorizedTraderIds(auth.userId)
      const requested = String(url.searchParams.get('ids') ?? '')
        .split(',').map((x) => x.trim()).filter((x) => /^[A-Za-z0-9-]{8,64}$/.test(x)).slice(0, 50)
      const ids = allowed == null ? requested : requested.filter((id) => allowed.has(id))
      const posMap = await getPositionsMap(ids)
      const traders = []
      for (const id of ids) {
        const account = await getAccountFull(id)
        if (!account || account.role !== 'trader') continue
        const posRow = posMap.get(id)
        const updatedAt = posRow?.updated_at ?? null
        const ageMs = updatedAt ? Date.now() - new Date(updatedAt).getTime() : Infinity
        traders.push({
          id,
          login: account.login,
          server: account.server,
          accountType: account.account_type,
          balance: posRow?.balance != null ? Number(posRow.balance) : (account.balance == null ? null : Number(account.balance)),
          currency: account.currency ?? null,
          positions: posRow ? parsePositionsJson(posRow.positions) : [],
          updatedAt,
          stale: !(ageMs <= 30000),
        })
      }
      return send(res, 200, { ok: true, traders })
    }

    // Quyidagilar server-issued session talab qiladi.
    const { userId, deviceId } = verifySession(req.headers.authorization)
    if (!(await devices.isActive(userId, deviceId))) {
      return send(res, 401, { ok: false, code: 'device_revoked', error: 'Bu qurilma hisobdan chiqarib tashlangan' })
    }

    // Profil rasmi: Telegram'dan olinadi, bot tokeni brauzerga chiqmaydi.
    if (req.method === 'GET' && url.pathname === '/api/me/photo') {
      const photo = await telegramPhoto(userId).catch(() => null)
      if (!photo) return send(res, 404, { ok: false, error: 'Rasm yo‘q' })
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': photo.length, 'Cache-Control': 'private, max-age=3600' })
      return res.end(photo)
    }

    if (req.method === 'GET' && url.pathname === '/api/devices') {
      await devices.touch(userId, deviceId)
      return send(res, 200, { ok: true, devices: await devices.list(userId, deviceId) })
    }
    const deviceMatch = url.pathname.match(/^\/api\/devices\/([A-Za-z0-9-]{8,64})$/)
    if (deviceMatch && (req.method === 'DELETE' || req.method === 'POST')) {
      // DELETE — chiqarib tashlash, POST — qayta ruxsat berish.
      if (deviceMatch[1] === deviceId) return send(res, 400, { ok: false, error: 'Hozirgi qurilmani chiqarib bo‘lmaydi' })
      const found = await devices.setRevoked(userId, deviceMatch[1], req.method === 'DELETE')
      return found ? send(res, 200, { ok: true }) : send(res, 404, { ok: false, error: 'Qurilma topilmadi' })
    }

    if (req.method === 'POST' && url.pathname === '/api/pin/code') {
      const code = pinCodes.issue(userId)
      if (!code) return send(res, 429, { ok: false, error: 'Kod yuborilgan. Bir daqiqadan keyin qayta urining.' })
      const sent = await tgSend('sendMessage', { chat_id: userId, text: `PIN-kodni tiklash kodi: ${code}\n5 daqiqa amal qiladi. Siz so‘ramagan bo‘lsangiz, hech kimga bermang.` })
        .then(() => true).catch(() => false)
      return sent ? send(res, 200, { ok: true }) : send(res, 502, { ok: false, error: 'Botdan xabar yuborilmadi. Botda /start bosing.' })
    }
    if (req.method === 'POST' && url.pathname === '/api/pin/verify') {
      const body = await readJson(req)
      return pinCodes.check(userId, body.code) ? send(res, 200, { ok: true }) : send(res, 400, { ok: false, error: 'Kod noto‘g‘ri yoki eskirgan' })
    }

    // Barcha treyderlar ro'yxati (follower kuzatishni tanlashi uchun): parolsiz, login niqoblangan.
    const profileMatch = url.pathname.match(/^\/api\/traders\/([A-Za-z0-9-]+)\/profile$/)
    if (req.method === 'GET' && profileMatch) {
      const profile = await traderProfile(profileMatch[1], userId)
      return profile ? send(res, 200, { ok: true, profile }) : send(res, 404, { ok: false, error: 'Treyder topilmadi' })
    }

    const priceMatch = url.pathname.match(/^\/api\/traders\/([A-Za-z0-9-]+)\/price$/)
    if (req.method === 'PUT' && priceMatch) {
      const account = await traderAccount(priceMatch[1])
      if (!account || Number(account.user_id) !== Number(userId)) return send(res, 403, { ok: false, error: 'Bu hisob sizniki emas' })
      const body = await readJson(req)
      if (!(await subs.setPrice(account.id, body.price))) return send(res, 400, { ok: false, error: 'Narx 0 dan 10000 gacha butun son bo‘lsin' })
      return send(res, 200, { ok: true })
    }

    if (url.pathname === '/api/channels' && req.method === 'GET') {
      return send(res, 200, { ok: true, channels: await channels.list(userId) })
    }
    if (url.pathname === '/api/channels' && req.method === 'POST') {
      const result = await channels.link(userId, (await readJson(req)).channel)
      return send(res, result.ok ? 201 : 400, result)
    }
    const channelMatch = url.pathname.match(/^\/api\/channels\/(-\d{1,19})$/)
    if (channelMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
      if (req.method === 'DELETE') await channels.remove(userId, channelMatch[1])
      else await channels.setEnabled(userId, channelMatch[1], (await readJson(req)).enabled === true)
      return send(res, 200, { ok: true })
    }

    if (url.pathname === '/api/prop-proofs' && req.method === 'GET') {
      const rows = await dbQuery('SELECT id, firm, phase, payout, status FROM prop_proofs WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId])
      return send(res, 200, { ok: true, proofs: rows.map((r) => ({ id: r.id, firm: r.firm, phase: PHASES[r.phase], payout: r.payout == null ? null : Number(r.payout), status: r.status })) })
    }
    if (url.pathname === '/api/prop-proofs' && req.method === 'POST') {
      if (!ADMIN_TELEGRAM_ID) return send(res, 503, { ok: false, error: 'Tekshiruvchi hali sozlanmagan' })
      const pending = await dbQuery("SELECT COUNT(*) AS n FROM prop_proofs WHERE user_id = ? AND status = 'pending'", [userId])
      if (Number(pending[0].n) >= 5) return send(res, 429, { ok: false, error: 'Tekshirilayotgan arizalar ko‘p. Javobni kuting.' })
      const checked = validateProof(await readJson(req, 15_000_000))
      if (!checked.ok) return send(res, 400, { ok: false, error: checked.error })
      const v = checked.value
      const id = crypto.randomUUID()
      const user = await getUser(userId)
      const caption = `Prop hujjati\nTreyder: ${user?.first_name ?? ''} ${user?.username ? '@' + user.username : ''} (id ${userId})\nKompaniya: ${v.firm}\nBosqich: ${PHASES[v.phase]}\nHisob: $${v.accountSize}\nYechilgan: ${v.payout ? '$' + v.payout : 'yo‘q'}`
      const keyboard = { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `prop:ok:${id}` }, { text: '❌ Rad etish', callback_data: `prop:no:${id}` }]] }
      await dbQuery('INSERT INTO prop_proofs (id, user_id, firm, phase, account_size, payout, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, userId, v.firm, v.phase, v.accountSize, v.payout, new Date().toISOString()])
      try {
        // Tugmalar oxirgi faylda: tekshiruvchi hammasini ko'rib keyin qaror qiladi.
        if (v.proof) await tgSendDocument(ADMIN_TELEGRAM_ID, v.certificate, 'sertifikat', `Sertifikat: ${v.firm}`)
        await tgSendDocument(ADMIN_TELEGRAM_ID, v.proof ?? v.certificate, v.proof ? 'payout' : 'sertifikat', caption, keyboard)
      } catch (error) {
        console.error('[prop] yuborilmadi:', error.message)
        await dbQuery('DELETE FROM prop_proofs WHERE id = ?', [id])
        return send(res, 502, { ok: false, error: 'Tekshiruvchiga yuborib bo‘lmadi. Keyinroq urining.' })
      }
      return send(res, 201, { ok: true })
    }

    if (req.method === 'GET' && url.pathname === '/api/traders') {
      const rows = pgPool
        ? (await pgPool.query(
            `SELECT a.id, a.user_id, a.login, a.server, a.account_type, a.balance, a.currency, a.status, u.first_name, u.username
             FROM mt5_accounts a LEFT JOIN users u ON u.id = a.user_id
             WHERE a.role = 'trader' ORDER BY a.created_at ASC`)).rows
        : db.prepare(
            `SELECT a.id, a.user_id, a.login, a.server, a.account_type, a.balance, a.currency, a.status, u.first_name AS first_name, u.username AS username
             FROM mt5_accounts a LEFT JOIN users u ON u.id = a.user_id
             WHERE a.role = 'trader' ORDER BY a.created_at ASC`).all()
      const traders = rows.map((row) => ({
        id: row.id,
        loginMasked: maskLogin(row.login),
        server: row.server,
        accountType: row.account_type,
        balance: row.balance == null ? null : Number(row.balance),
        currency: row.currency ?? null,
        status: row.status,
        ownerName: row.first_name || null,
        own: Number(row.user_id) === Number(userId),
      }))
      // Umumiy ro'yxatga faqat "Treyder" sifatida ro'yxatdan o'tganlar chiqadi.
      await Promise.all(rows.map(async (row, i) => {
        let reg = null
        try { reg = JSON.parse((await getState(Number(row.user_id), 'ct_registration_v1'))?.value ?? 'null') } catch {}
        traders[i].listed = reg?.role === 'trader'
        if (!traders[i].listed) return
        traders[i].ownerName = [reg.firstName, reg.lastName].filter(Boolean).join(' ') || traders[i].ownerName
        const profile = await traderProfile(row.id, userId)
        traders[i].score = profile?.score ?? 0
        traders[i].month = monthResult(profile?.stats)
      }))
      return send(res, 200, { ok: true, traders })
    }

    // Shaxsiy agent tokeni: yaratish/yangilash (ochiq token faqat shu javobda), holat, bekor qilish.
    if (req.method === 'POST' && url.pathname === '/api/agent/token') {
      const token = `lfax_${crypto.randomBytes(24).toString('hex')}`
      await setUserAgentToken(userId, hashAgentToken(token), new Date().toISOString())
      return send(res, 200, { ok: true, token })
    }
    if (req.method === 'GET' && url.pathname === '/api/agent/token') {
      const info = await getUserAgentTokenInfo(userId)
      return send(res, 200, { ok: true, ...info })
    }
    if (req.method === 'DELETE' && url.pathname === '/api/agent/token') {
      await setUserAgentToken(userId, null, null)
      return send(res, 200, { ok: true })
    }

    if (req.method === 'GET' && url.pathname === '/api/mt5/accounts') {
      // So'rovlar birga ketadi (birin-ketin emas).
      const [[rows, positionsMap], tokenInfo, savedPasswords] = await Promise.all([
        listMt5Accounts(userId).then(async (list) => [list, await getPositionsMap(list.map((row) => row.id))]),
        getUserAgentTokenInfo(userId).catch(() => ({ hasToken: false })),
        listSavedPasswords(userId),
      ])
      const accounts = rows.map((row) => publicAccount(row, positionsMap.get(row.id)))
      return send(res, 200, { ok: true, accounts, savedPasswords, agentConfigured: Boolean(MT5_AGENT_TOKEN) || tokenInfo.hasToken })
    }

    // Ilova ichidagi jonli grafik: bitim + uning simvoli shamlari (agent yuborgan).
    const chartMatch = url.pathname.match(/^\/api\/mt5\/accounts\/([A-Za-z0-9-]+)\/positions\/(\d+)\/chart$/)
    if (req.method === 'GET' && chartMatch) {
      const account = await findAccountForUser(chartMatch[1], userId)
      if (!account) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      const map = await getPositionsMap([account.id])
      const row = map.get(account.id)
      if (!row) return send(res, 404, { ok: false, error: 'Pozitsiyalar topilmadi', closed: true })
      const positions = parsePositionsJson(row.positions)
      const pos = positions.find((item) => Number(item.ticket) === Number(chartMatch[2]))
      if (!pos) return send(res, 404, { ok: false, error: 'Bitim yopilgan', closed: true })
      let candlesMap = {}
      try { candlesMap = row.candles ? JSON.parse(row.candles) : {} } catch {}
      return send(res, 200, {
        ok: true, accountId: account.id, role: account.role,
        position: pos, candles: candlesFor(account.id, candlesMap, pos.symbol, ['M1', 'M15'].includes(url.searchParams.get('tf')) ? url.searchParams.get('tf') : 'M5') ?? [], updatedAt: row.updated_at,
        theme: await chartThemeFor(account.id), currency: account.currency ?? null,
      })
    }

    // Yopilgan bitimlar tarixi (Results/Journal/Calendar/Analytics uchun).
    if (req.method === 'GET' && url.pathname === '/api/mt5/history') {
      const accountId = String(url.searchParams.get('accountId') ?? '')
      const limitRaw = Number(url.searchParams.get('limit') ?? 200)
      const limit = Number.isFinite(limitRaw) ? Math.min(500, Math.max(1, Math.round(limitRaw))) : 200
      let rows
      if (accountId) {
        const account = await findAccountForUser(accountId, userId)
        if (!account) return send(res, 404, { ok: false, error: 'Account topilmadi' })
        if (pgPool) {
          rows = (await pgPool.query(
            `SELECT ticket, symbol, type, volume, entry, sl, tp, is_copy, opened_at, close_price, close_time, close_reason, last_profit, mod_history
             FROM trade_trackers WHERE account_id = $1 AND close_time IS NOT NULL ORDER BY close_time DESC LIMIT $2`,
            [accountId, limit],
          )).rows
        } else {
          rows = db.prepare(
            `SELECT ticket, symbol, type, volume, entry, sl, tp, is_copy, opened_at, close_price, close_time, close_reason, last_profit, mod_history
             FROM trade_trackers WHERE account_id = ? AND close_time IS NOT NULL ORDER BY close_time DESC LIMIT ?`,
          ).all(accountId, limit)
        }
      } else {
        if (pgPool) {
          rows = (await pgPool.query(
            `SELECT ticket, account_id, symbol, type, volume, entry, sl, tp, is_copy, opened_at, close_price, close_time, close_reason, last_profit, mod_history
             FROM trade_trackers WHERE user_id = $1 AND close_time IS NOT NULL ORDER BY close_time DESC LIMIT $2`,
            [userId, limit],
          )).rows
        } else {
          rows = db.prepare(
            `SELECT ticket, account_id, symbol, type, volume, entry, sl, tp, is_copy, opened_at, close_price, close_time, close_reason, last_profit, mod_history
             FROM trade_trackers WHERE user_id = ? AND close_time IS NOT NULL ORDER BY close_time DESC LIMIT ?`,
          ).all(userId, limit)
        }
      }
      const trades = rows.map((row) => ({
        ticket: Number(row.ticket),
        accountId: row.account_id ?? accountId ?? null,
        symbol: row.symbol || '',
        type: Number(row.type) || 0,
        volume: Number(row.volume) || 0,
        entry: Number(row.entry) || 0,
        sl: Number(row.sl) || 0,
        tp: Number(row.tp) || 0,
        isCopy: Number(row.is_copy) === 1,
        openedAt: row.opened_at ? Number(row.opened_at) : null,
        closePrice: row.close_price == null ? null : Number(row.close_price),
        closeTime: row.close_time ? Number(row.close_time) * 1000 : null,
        reason: row.close_reason || '',
        profit: Number(row.last_profit) || 0,
        ownStops: String(row.mod_history || '').includes('"kind":"own"'),
      }))
      return send(res, 200, { ok: true, trades })
    }

    if (url.pathname === '/api/wins' && req.method === 'GET') {
      if (!userId) return send(res, 401, { ok: false, error: 'Session kerak' })
      return send(res, 200, { ok: true, wins: await listWins(chatDb) })
    }
    if (url.pathname === '/api/trade-chat/counts' && req.method === 'GET') {
      if (!userId) return send(res, 401, { ok: false, error: 'Session kerak' })
      return send(res, 200, { ok: true, counts: await countMessages(chatDb, userId) })
    }
    const chatMatch = url.pathname.match(/^\/api\/trade-chat\/([A-Za-z0-9-]+)\/(\d+)(?:\/([A-Za-z0-9-]+))?$/)
    if (chatMatch) {
      if (!userId) return send(res, 401, { ok: false, error: 'Session kerak' })
      const thread = await resolveThread(chatDb, userId, chatMatch[1], Number(chatMatch[2]))
      if (!thread) return send(res, 404, { ok: false, error: 'Bu bitim uchun chat yo‘q' })
      if (req.method === 'GET' && !chatMatch[3]) return send(res, 200, { ok: true, messages: await listMessages(chatDb, userId, thread) })
      if (req.method === 'POST' && !chatMatch[3]) {
        const body = await readJson(req)
        const result = await addMessage(chatDb, userId, thread, body.text)
        return result.ok ? send(res, 201, { ok: true }) : send(res, result.code, { ok: false, error: result.error })
      }
      if (req.method === 'DELETE' && chatMatch[3]) {
        const removed = await deleteMessage(chatDb, userId, thread, chatMatch[3])
        return removed ? send(res, 200, { ok: true }) : send(res, 403, { ok: false, error: 'O‘chirib bo‘lmaydi' })
      }
    }

    // Telefon/bot buyruqlari: SAVE (ochiq bitimlarni yopish), XAVFSIZ (faqat treyder: SLni foydaga).
    if (req.method === 'POST' && url.pathname === '/api/mt5/commands') {
      const body = await readJson(req)
      const type = String(body.type ?? '')
      if (!COMMAND_TYPES.has(type)) return send(res, 400, { ok: false, error: 'type yaroqsiz: close, close_all yoki breakeven' })
      const account = await findAccountForUser(String(body.accountId ?? ''), userId)
      if (!account) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      if (type === 'breakeven' && account.role !== 'trader') return send(res, 400, { ok: false, error: 'XAVFSIZ faqat treyder hisobida ishlaydi' })
      if (type === 'close_all' || type === 'breakeven') {
        const posMap = await getPositionsMap([account.id])
        const prow = posMap.get(account.id)
        const openCount = prow ? parsePositionsJson(prow.positions).length : 0
        if (!openCount) return send(res, 400, { ok: false, error: 'Ochiq bitim yo‘q' })
      }
      let stored = type
      if (type === 'close') {
        const ticket = Number(body.ticket)
        const pos = parsePositionsJson((await getPositionsMap([account.id])).get(account.id)?.positions ?? '[]')
          .find((item) => Number(item.ticket) === ticket)
        if (!pos) return send(res, 400, { ok: false, error: 'Bitim topilmadi' })
        if (account.role === 'copier' && !(Number(pos.magic) === 770077 || String(pos.comment || '').startsWith('LF:'))) {
          return send(res, 400, { ok: false, error: 'Faqat nusxa bitim yopiladi' })
        }
        stored = `close:${ticket}`
      }
      const command = await createCommand(account.id, userId, stored)
      return send(res, 201, { ok: true, command })
    }

    const mt5CommandMatch = url.pathname.match(/^\/api\/mt5\/commands\/([A-Za-z0-9-]+)$/)
    if (req.method === 'GET' && mt5CommandMatch) {
      const row = await getCommandForUser(mt5CommandMatch[1], userId)
      if (!row) return send(res, 404, { ok: false, error: 'Buyruq topilmadi' })
      return send(res, 200, { ok: true, command: publicCommand(row) })
    }

    if (req.method === 'POST' && url.pathname === '/api/mt5/accounts') {
      if (!ACCOUNT_KEY) return send(res, 503, { ok: false, error: 'SESSION_SECRET sozlanmagan' })
      const body = await readJson(req)
      // Parol yozilmagan bo'lsa, eslab qolingani ishlatiladi.
      if (!body.password) {
        const secret = await findSecret(userId, String(body.login ?? '').trim(), String(body.server ?? '').trim())
        if (secret) body.password = decryptText(secret, ACCOUNT_KEY)
      }
      const checked = validateAccountInput(body)
      if (!checked.ok) return send(res, 400, { ok: false, error: checked.error })
      // Ulangan hisobni qayta kiritish rolini o'zgartirmaydi.
      const existing = (await dbQuery('SELECT role FROM mt5_accounts WHERE user_id = ? AND login = ? AND server = ?', [userId, checked.value.login, checked.value.server]))[0]
      if (existing) checked.value.role = existing.role
      const row = await saveMt5Account(userId, checked.value)
      await rememberSecret(userId, checked.value.login, checked.value.server, encryptText(checked.value.password, ACCOUNT_KEY))
      return send(res, 201, { ok: true, account: publicAccount(row) })
    }

    if (req.method === 'POST' && url.pathname === '/api/mt5/saved/forget') {
      const body = await readJson(req)
      await dbQuery('DELETE FROM mt5_saved_secrets WHERE user_id = ? AND login = ? AND server = ?', [userId, String(body.login ?? ''), String(body.server ?? '')])
      return send(res, 200, { ok: true })
    }

    const mt5AccountMatch = url.pathname.match(/^\/api\/mt5\/accounts\/([A-Za-z0-9-]+)$/)
    if (req.method === 'PATCH' && mt5AccountMatch) {
      const body = await readJson(req)
      const hasRole = Object.prototype.hasOwnProperty.call(body, 'role')
      const hasLot = ['lotMode', 'lotValue', 'maxLot'].some((key) => Object.prototype.hasOwnProperty.call(body, key))
      const hasFollow = Object.prototype.hasOwnProperty.call(body, 'followTraderIds')
      const hasPause = Object.prototype.hasOwnProperty.call(body, 'paused')
      const hasWeights = Object.prototype.hasOwnProperty.call(body, 'followWeights')
      const hasTheme = Object.prototype.hasOwnProperty.call(body, 'chartTheme')
      const hasSettings = hasLot || hasFollow || hasPause || hasWeights || hasTheme
      if (!hasRole && !hasSettings) return send(res, 400, { ok: false, error: 'O‘zgartirish uchun maydon yo‘q' })
      let updated = false
      if (hasRole) {
        const role = String(body.role ?? '')
        if (!['trader', 'copier'].includes(role)) return send(res, 400, { ok: false, error: 'role yaroqsiz' })
        updated = await setMt5AccountRole(userId, mt5AccountMatch[1], role) || updated
      }
      if (hasTheme) {
        const theme = body.chartTheme === null ? null : parseChartTheme(body.chartTheme)
        if (body.chartTheme !== null && !theme) return send(res, 400, { ok: false, error: 'Grafik ranglari yaroqsiz' })
        const own = await findAccountForUser(mt5AccountMatch[1], userId)
        if (!own) return send(res, 404, { ok: false, error: 'Account topilmadi' })
        if ((await getAccountById(own.id))?.role !== 'trader') return send(res, 400, { ok: false, error: 'Grafik ko‘rinishi faqat treyder hisobida tanlanadi' })
        await dbQuery('UPDATE mt5_accounts SET chart_theme = ?, updated_at = ? WHERE id = ? AND user_id = ?', [theme ? JSON.stringify(theme) : null, new Date().toISOString(), own.id, userId])
        updated = true
      }
      if (hasLot) {
        const current = await getAccountSettings(userId, mt5AccountMatch[1])
        if (!current) return send(res, 404, { ok: false, error: 'Account topilmadi' })
        const merged = {
          lotMode: Object.prototype.hasOwnProperty.call(body, 'lotMode') ? body.lotMode : current.lot_mode,
          lotValue: Object.prototype.hasOwnProperty.call(body, 'lotValue') ? body.lotValue : current.lot_value,
          maxLot: Object.prototype.hasOwnProperty.call(body, 'maxLot') ? body.maxLot : current.max_lot,
        }
        const checked = validateCopySettings(merged)
        if (!checked.ok) return send(res, 400, { ok: false, error: checked.error })
        updated = await setMt5AccountSettings(userId, mt5AccountMatch[1], checked.value) || updated
      }
      if (hasFollow) {
        const checkedFollow = validateFollowList(body.followTraderIds)
        if (!checkedFollow.ok) return send(res, 400, { ok: false, error: checkedFollow.error })
        for (const tid of checkedFollow.value) {
          const trow = await getAccountById(tid)
          if (!trow || trow.role !== 'trader') return send(res, 400, { ok: false, error: 'Treyder hisob topilmadi' })
          const owner = await traderAccount(tid)
          if (!(await subs.hasAccess(userId, tid, owner?.user_id))) return send(res, 402, { ok: false, error: 'Avval bu treyderga obuna bo‘ling' })
        }
        const current = (await dbQuery('SELECT follow_trader_ids FROM mt5_accounts WHERE id = ? AND user_id = ?', [mt5AccountMatch[1], userId]))[0]
        if (!current) return send(res, 404, { ok: false, error: 'Account topilmadi' })
        // Tanlangan treyder keyin o'zgartirilmaydi.
        const chosen = parseIdList(current.follow_trader_ids)
        if (chosen.length && JSON.stringify(chosen) !== JSON.stringify(checkedFollow.value)) {
          return send(res, 409, { ok: false, error: 'Treyder tanlangan, uni o‘zgartirib bo‘lmaydi' })
        }
        updated = await setAccountFollowList(userId, mt5AccountMatch[1], checkedFollow.value) || updated
      }
      if (hasWeights) {
        const checkedWeights = validateFollowWeights(body.followWeights)
        if (!checkedWeights.ok) return send(res, 400, { ok: false, error: checkedWeights.error })
        const exists = await getAccountSettings(userId, mt5AccountMatch[1])
        if (!exists) return send(res, 404, { ok: false, error: 'Account topilmadi' })
        updated = await setAccountFollowWeights(userId, mt5AccountMatch[1], checkedWeights.value) || updated
      }
      if (hasPause) {
        if (typeof body.paused !== 'boolean') return send(res, 400, { ok: false, error: 'paused boolean bo‘lishi kerak' })
        const exists = await getAccountSettings(userId, mt5AccountMatch[1])
        if (!exists) return send(res, 404, { ok: false, error: 'Account topilmadi' })
        const selfRow = await getAccountById(mt5AccountMatch[1])
        if (!selfRow || selfRow.role !== 'copier') return send(res, 400, { ok: false, error: 'Pauza faqat follower hisobida ishlaydi' })
        updated = await setAccountPaused(userId, mt5AccountMatch[1], body.paused) || updated
      }
      if (!updated) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      return send(res, 200, { ok: true })
    }
    if (req.method === 'DELETE' && mt5AccountMatch) {
      const removed = await deleteMt5Account(userId, mt5AccountMatch[1])
      if (!removed) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      return send(res, 200, { ok: true })
    }

    if (req.method === 'GET' && url.pathname === '/api/me') {
      const user = await getUser(userId)
      if (!user) return send(res, 404, { ok: false, error: 'User topilmadi' })
      return send(res, 200, { ok: true, user })
    }

    const stateMatch = url.pathname.match(/^\/api\/state\/([A-Za-z0-9_:-]+)$/)
    if (stateMatch) {
      const key = stateMatch[1]
      if (!ALLOWED_STATE_KEYS.has(key)) return send(res, 400, { ok: false, error: 'Kalit ruxsat etilmagan' })

      if (req.method === 'GET') {
        const row = await getState(userId, key)
        return send(res, 200, { ok: true, value: row ? JSON.parse(row.value) : null })
      }

      if (req.method === 'PUT') {
        const body = await readJson(req)
        if (!Object.prototype.hasOwnProperty.call(body, 'value')) return send(res, 400, { ok: false, error: 'value kerak' })
        let value = body.value
        if (key === 'ct_registration_v1') {
          const checked = validateRegistration(value)
          if (!checked.ok) return send(res, 400, { ok: false, error: checked.error })
          value = checked.value
        }
        await putState(userId, key, JSON.stringify(value))
        return send(res, 200, { ok: true })
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/notify') {
      const body = await readJson(req)
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      if (!text) return send(res, 400, { ok: false, error: 'text kerak' })
      const result = await sendTelegramMessage(userId, text.slice(0, 4000))
      return send(res, 200, { ok: true, result })
    }

    return send(res, 404, { ok: false, error: 'Not found' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Xato'
    // Maxfiy token/stack chiqmaydi. Haqiqiy xato loglarda ehtiyot bo'lish kerak.
    return send(res, message.includes('Session') ? 401 : 400, { ok: false, error: message })
  }
})

server.listen(PORT, () => {
  console.log(`CopyTrade backend http://localhost:${PORT}`)
  if (!BOT_TOKEN) console.log('Ogohlantirish: BOT_TOKEN yo‘q')
  if (!SESSION_SECRET) console.log('Ogohlantirish: SESSION_SECRET yo‘q')
})
