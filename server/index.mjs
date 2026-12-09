// CopyTrade Mini App backend.
// Node 22+, maxfiy kalitlar faqat env. Real pul/birja API ishlatilmaydi.
import http from 'node:http'
import crypto from 'node:crypto'
import { mkdirSync, createReadStream, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { isValid, parse } from '@telegram-apps/init-data-node'
import { deriveAccountKey, encryptText, decryptText, maskLogin, validateAccountInput, validateCopySettings } from './mt5-accounts.mjs'
import { buildChartUrl, buildChartWidgetHtml, buildWidgetState, tradeCaption, tradeKeyboard, parseCommandCallback, commandTypeForAction, isCopyPosition } from './bot.mjs'
import { renderMt5Chart } from './mt5-chart.mjs'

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
    id INTEGER PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    last_name TEXT,
    photo_url TEXT,
    language_code TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS app_state (
    user_id INTEGER NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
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

if (usePostgres) {
  const { Pool } = await import('pg')
  pgPool = new Pool({
    connectionString: DATABASE_URL,
    ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
  })
  await pgPool.query(postgresSchema)
} else {
  mkdirSync(dirname(DB_PATH), { recursive: true })
  db = new DatabaseSync(DB_PATH)
  db.exec(sqliteSchema)
}

// Eski bazaga yangi ustunlarni qo'shamiz (migratsiya).
async function ensureAccountColumns() {
  const columns = [
    ['lot_mode', "TEXT NOT NULL DEFAULT 'proportional'"],
    ['lot_value', 'REAL NOT NULL DEFAULT 0'],
    ['max_lot', 'REAL NOT NULL DEFAULT 5'],
    ['balance', 'REAL'],
    ['currency', 'TEXT'],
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

await ensureAccountColumns()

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

const ACCOUNT_COLUMNS = 'id, user_id, role, login, server, account_type, status, status_message, lot_mode, lot_value, max_lot, balance, currency, created_at, updated_at'

function parsePositionsJson(raw) {
  try { const value = JSON.parse(raw); return Array.isArray(value) ? value : [] } catch { return [] }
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
    status: row.status,
    statusMessage: row.status_message ?? null,
    lotMode: row.lot_mode ?? 'proportional',
    lotValue: Number(row.lot_value ?? 0),
    maxLot: Number(row.max_lot ?? 5),
    balance: liveBalance != null && Number.isFinite(liveBalance) ? liveBalance : (row.balance == null ? null : Number(row.balance)),
    currency: row.currency ?? null,
    // Agent yuboradigan jonli ochiq pozitsiyalar (Portfel kartasi uchun).
    positions: posRow ? parsePositionsJson(posRow.positions) : [],
    equity: posRow?.equity == null ? null : Number(posRow.equity),
    profit: posRow?.profit == null ? null : Number(posRow.profit),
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

async function deleteMt5Account(userId, id) {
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

async function listAccountsForAgent() {
  const rows = pgPool
    ? (await pgPool.query(`SELECT ${ACCOUNT_COLUMNS}, secret FROM mt5_accounts ORDER BY created_at ASC`)).rows
    : db.prepare(`SELECT ${ACCOUNT_COLUMNS}, secret FROM mt5_accounts ORDER BY created_at ASC`).all()
  return rows.map((row) => {
    let password = null
    try { password = decryptText(row.secret, ACCOUNT_KEY) } catch {}
    return {
      id: row.id,
      userId: row.user_id,
      role: row.role,
      login: row.login,
      server: row.server,
      accountType: row.account_type,
      status: row.status,
      statusMessage: row.status_message ?? null,
      lotMode: row.lot_mode ?? 'proportional',
      lotValue: Number(row.lot_value ?? 0),
      maxLot: Number(row.max_lot ?? 5),
      balance: row.balance == null ? null : Number(row.balance),
      currency: row.currency ?? null,
      password,
    }
  })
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
    })
  }
  return out
}

function cleanCandles(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const out = {}
  for (const [rawSymbol, rowsRaw] of Object.entries(input).slice(0, 20)) {
    const symbol = String(rawSymbol).slice(0, 32)
    if (!Array.isArray(rowsRaw)) continue
    const rows = []
    for (const row of rowsRaw.slice(-120)) {
      if (!Array.isArray(row) || row.length < 5) continue
      const nums = row.slice(0, 5).map(Number)
      if (!nums.every(Number.isFinite) || !(nums[0] > 0) || nums[2] < nums[3]) continue
      rows.push(nums)
    }
    if (rows.length) out[symbol] = rows
  }
  return out
}

async function setAccountPositions(id, positions, balance, equity, profit, candlesJson = null) {
  const now = new Date().toISOString()
  const json = JSON.stringify(positions)
  if (pgPool) {
    const found = await pgPool.query('SELECT id FROM mt5_accounts WHERE id = $1', [id])
    if (!found.rows.length) return false
    await pgPool.query(
      `INSERT INTO mt5_positions (account_id, positions, balance, equity, profit, candles, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT(account_id) DO UPDATE SET positions=excluded.positions, balance=excluded.balance,
         equity=excluded.equity, profit=excluded.profit, candles=excluded.candles, updated_at=excluded.updated_at`,
      [id, json, balance, equity, profit, candlesJson, now],
    )
    return true
  }
  const exists = db.prepare('SELECT id FROM mt5_accounts WHERE id = ?').get(id)
  if (!exists) return false
  db.prepare(
    `INSERT INTO mt5_positions (account_id, positions, balance, equity, profit, candles, updated_at)
     VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(account_id) DO UPDATE SET positions=excluded.positions, balance=excluded.balance,
       equity=excluded.equity, profit=excluded.profit, candles=excluded.candles, updated_at=excluded.updated_at`,
  ).run(id, json, balance, equity, profit, candlesJson, now)
  return true
}

async function getPositionsMap(ids) {
  const map = new Map()
  if (!ids.length) return map
  if (pgPool) {
    const result = await pgPool.query(
      'SELECT account_id, positions, balance, equity, profit, candles, updated_at FROM mt5_positions WHERE account_id = ANY($1)',
      [ids],
    )
    for (const row of result.rows) map.set(row.account_id, row)
    return map
  }
  const stmt = db.prepare('SELECT account_id, positions, balance, equity, profit, candles, updated_at FROM mt5_positions WHERE account_id = ?')
  for (const id of ids) {
    const row = stmt.get(id)
    if (row) map.set(row.account_id, row)
  }
  return map
}

const COMMAND_TYPES = new Set(['close_all', 'breakeven'])

async function findAccountForUser(accountId, userId) {
  if (!accountId) return null
  if (pgPool) {
    const result = await pgPool.query('SELECT id, user_id, role, login, server FROM mt5_accounts WHERE id = $1 AND user_id = $2', [accountId, userId])
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT id, user_id, role, login, server FROM mt5_accounts WHERE id = ? AND user_id = ?').get(accountId, userId) ?? null
}

async function getAccountBasic(id) {
  if (pgPool) {
    const result = await pgPool.query('SELECT id, user_id, role, login, server FROM mt5_accounts WHERE id = $1', [id])
    return result.rows[0] ?? null
  }
  return db.prepare('SELECT id, user_id, role, login, server FROM mt5_accounts WHERE id = ?').get(id) ?? null
}

async function createCommand(accountId, userId, type) {
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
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
  return {
    id: row.id,
    accountId: row.account_id,
    type: row.type,
    status: row.status,
    resultMessage: row.result_message ?? null,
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

async function listPendingCommands(limit = 20) {
  const now = new Date().toISOString()
  const staleBefore = new Date(Date.now() - 60000).toISOString()
  let rows
  if (pgPool) {
    rows = (await pgPool.query(
      `SELECT c.id, c.account_id, c.type, a.role, a.login FROM mt5_commands c
       JOIN mt5_accounts a ON a.id = c.account_id
       WHERE c.status = 'pending' OR (c.status = 'processing' AND c.claimed_at < $1)
       ORDER BY c.created_at ASC LIMIT $2`,
      [staleBefore, limit],
    )).rows
    for (const row of rows) {
      await pgPool.query("UPDATE mt5_commands SET status = 'processing', claimed_at = $1, updated_at = $1 WHERE id = $2", [now, row.id])
    }
  } else {
    rows = db.prepare(
      `SELECT c.id AS id, c.account_id AS account_id, c.type AS type, a.role AS role, a.login AS login
       FROM mt5_commands c JOIN mt5_accounts a ON a.id = c.account_id
       WHERE c.status = 'pending' OR (c.status = 'processing' AND c.claimed_at < ?)
       ORDER BY c.created_at ASC LIMIT ?`,
    ).all(staleBefore, limit)
    const claim = db.prepare("UPDATE mt5_commands SET status = 'processing', claimed_at = ?, updated_at = ? WHERE id = ?")
    for (const row of rows) claim.run(now, now, row.id)
  }
  return rows.map((row) => ({ id: row.id, accountId: row.account_id, type: row.type, role: row.role, login: row.login }))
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

function verifyAgentToken(req) {
  if (!MT5_AGENT_TOKEN) return { ok: false, code: 503, error: 'MT5_AGENT_TOKEN sozlanmagan' }
  const given = Buffer.from(String(req.headers['x-agent-token'] ?? ''))
  const expected = Buffer.from(MT5_AGENT_TOKEN)
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return { ok: false, code: 401, error: 'Agent token yaroqsiz' }
  }
  return { ok: true }
}

function base64urlJson(value) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')
}

function signSession(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
}

function createSession(userId) {
  const now = Math.floor(Date.now() / 1000)
  const payload = base64urlJson({ uid: userId, iat: now, exp: now + SESSION_TTL_SECONDS })
  return `${payload}.${signSession(payload)}`
}

function verifySession(header) {
  if (!SESSION_SECRET) throw new Error('SESSION_SECRET sozlanmagan')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : ''
  const [payload, signature] = token.split('.')
  if (!payload || !signature) throw new Error('Session token kerak')

  const expected = signSession(payload)
  const sig = Buffer.from(signature, 'base64url')
  const exp = Buffer.from(expected, 'base64url')
  if (sig.length !== exp.length || !crypto.timingSafeEqual(sig, exp)) throw new Error('Session token yaroqsiz')

  const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  if (!data.uid || !data.exp || data.exp < Math.floor(Date.now() / 1000)) throw new Error('Session token muddati tugagan')
  return data.uid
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS')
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

async function tgSend(method, payload, timeoutMs = 15000) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(`Telegram ${method}: ${data.description ?? response.status}`)
  return data.result
}

const WIDGET_HTML = buildChartWidgetHtml()

// Jonli vijet: bitim ochiq turgancha har 3 soniyada yangi narx/shamlar yuborib turiladi.
// Vijet canvasda chizadi va narxni silliq animatsiya qiladi (Bot API 10.4 sendWidget).
const liveWidgets = new Map()

function widgetKey(chatId, messageId) { return `${chatId}:${messageId}` }

function scheduleWidgetTick(key, delay) {
  const job = liveWidgets.get(key)
  if (!job) return
  job.timer = setTimeout(() => { void tickLiveWidget(key) }, delay)
  if (typeof job.timer.unref === 'function') job.timer.unref()
}

function stopLiveWidget(key) {
  const job = liveWidgets.get(key)
  if (!job) return
  clearTimeout(job.timer)
  liveWidgets.delete(key)
}

function startLiveWidget(account, pos, messageId, mode = 'photo', keyboard = null) {
  const key = widgetKey(account.user_id, messageId)
  if (liveWidgets.has(key)) return
  liveWidgets.set(key, {
    accountId: account.id, chatId: account.user_id, messageId, mode, keyboard,
    ticket: Number(pos.ticket), startedAt: Date.now(), failures: 0, running: false, timer: null,
    lastStateJson: null, lastKey: null, lastPhoto: null, lastCaption: '', isCopy: isCopyPosition(pos),
  })
  scheduleWidgetTick(key, mode === 'photo' ? 5000 : 3000)
}

async function tickLiveWidget(key) {
  const job = liveWidgets.get(key)
  if (!job || job.running) return
  job.running = true
  try {
    if (Date.now() - job.startedAt > 30 * 60 * 1000) { stopLiveWidget(key); return }
    const map = await getPositionsMap([job.accountId])
    const row = map.get(job.accountId)
    const positions = row ? parsePositionsJson(row.positions) : []
    const pos = positions.find((item) => Number(item.ticket) === job.ticket)
    let candlesMap = {}
    try { candlesMap = row?.candles ? JSON.parse(row.candles) : {} } catch {}
    if (!pos) {
      // Bitim yopildi: yakuniy holatni qoldirib to'xtaymiz.
      try {
        if (job.mode === 'widget' && job.lastStateJson) {
          const last = JSON.parse(job.lastStateJson)
          last.closed = true
          await tgSend('editMessageWidgetData', { chat_id: job.chatId, message_id: job.messageId, chat_data: JSON.stringify(last) })
        } else if (job.mode === 'photo') {
          const finalCaption = `✅ Bitim yopildi\n${job.lastCaption}`.slice(0, 1024)
          const buf = job.lastTrade ? mt5ChartBuffer(job.lastTrade, candlesMap?.[job.lastTrade.symbol]) : null
          if (buf) {
            await tgEditPhotoFile(job.chatId, job.messageId, buf, finalCaption, job.keyboard)
          } else if (job.lastPhoto) {
            await tgSend('editMessageMedia', {
              chat_id: job.chatId, message_id: job.messageId,
              media: { type: 'photo', media: job.lastPhoto, caption: finalCaption },
              reply_markup: job.keyboard,
            })
          }
        }
      } catch {}
      stopLiveWidget(key)
      return
    }
    const account = await getAccountBasic(job.accountId)
    const trade = {
      symbol: pos.symbol, side: Number(pos.type) === 1 ? 'SELL' : 'BUY', volume: pos.volume,
      entry: pos.price_open, current: pos.price_current, sl: pos.sl, tp: pos.tp,
    }
    if (job.mode === 'widget') {
      const stateJson = buildWidgetState({ ...trade, profit: pos.profit, ticket: pos.ticket, role: account?.role }, candlesMap?.[pos.symbol])
      job.lastStateJson = stateJson
      await tgSend('editMessageWidgetData', { chat_id: job.chatId, message_id: job.messageId, chat_data: stateJson })
    } else {
      const caption = tradeCaption({ ...trade, profit: pos.profit, isCopy: job.isCopy })
      const editKey = `${trade.symbol}|${trade.current}|${pos.profit}|${caption}`
      job.lastTrade = trade
      if (editKey !== job.lastKey) {
        job.lastKey = editKey
        job.lastCaption = caption
        const buf = mt5ChartBuffer(trade, candlesMap?.[pos.symbol])
        if (buf) {
          await tgEditPhotoFile(job.chatId, job.messageId, buf, caption, job.keyboard)
          job.lastPhoto = null
        } else {
          const photo = buildChartUrl(trade, candlesMap?.[pos.symbol])
          job.lastPhoto = photo
          await tgSend('editMessageMedia', {
            chat_id: job.chatId, message_id: job.messageId,
            media: { type: 'photo', media: photo, caption: caption.slice(0, 1024) },
            reply_markup: job.keyboard,
          })
        }
      }
    }
    job.failures = 0
    scheduleWidgetTick(key, job.mode === 'photo' ? 5000 : 3000)
  } catch (error) {
    const message = String(error.message || '')
    if (message.includes('message is not modified')) {
      job.failures = 0
      scheduleWidgetTick(key, job.mode === 'photo' ? 5000 : 3000)
    } else {
      job.failures++
      if (job.failures >= 8) { stopLiveWidget(key); return }
      scheduleWidgetTick(key, Math.min(120000, (job.mode === 'photo' ? 5000 : 3000) * Math.pow(2, job.failures)))
    }
  } finally {
    const current = liveWidgets.get(key)
    if (current) current.running = false
  }
}

async function tgSendPhotoFile(chatId, buffer, caption, keyboard) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('caption', caption.slice(0, 1024))
  form.append('reply_markup', JSON.stringify(keyboard))
  form.append('photo', new Blob([buffer], { type: 'image/png' }), 'chart.png')
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(30000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(`Telegram sendPhoto: ${data.description ?? response.status}`)
  return data.result
}

async function tgEditPhotoFile(chatId, messageId, buffer, caption, keyboard) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN sozlanmagan')
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('message_id', String(messageId))
  form.append('media', JSON.stringify({ type: 'photo', media: 'attach://chart.png', caption: caption.slice(0, 1024) }))
  if (keyboard) form.append('reply_markup', JSON.stringify(keyboard))
  form.append('chart.png', new Blob([buffer], { type: 'image/png' }), 'chart.png')
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageMedia`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(30000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(`Telegram editMessageMedia: ${data.description ?? response.status}`)
  return data.result
}

// Bitimning MT5-uslubidagi rasmini tayyorlaydi; bo'lmasa QuickChart URLiga qaytadi (edit uchun).
function mt5ChartBuffer(trade, candles) {
  try { return renderMt5Chart(trade, candles) } catch { return null }
}

async function sendTradeWidget(account, pos, candles) {
  const side = Number(pos.type) === 1 ? 'SELL' : 'BUY'
  const trade = {
    symbol: pos.symbol, side, volume: pos.volume, entry: pos.price_open,
    current: pos.price_current, sl: pos.sl, tp: pos.tp,
  }
  const caption = tradeCaption({ ...trade, profit: pos.profit, isCopy: isCopyPosition(pos) })
  const keyboard = tradeKeyboard(account.id, account.role)
  // HTML-vijdetlar Telegram tomonidan oddiy botlar uchun yopilgan (INPUT_MEDIA_WIDGET_NOT_ALLOWED,
  // 13-noy 2026). TELEGRAM_WIDGETS=1 bo'lsa yana uriniladi; aks holda jonli tahrirlanadigan foto-vijdet.
  if (process.env.TELEGRAM_WIDGETS === '1') {
    try {
      const stateJson = buildWidgetState({ ...trade, profit: pos.profit, ticket: pos.ticket, role: account.role }, candles)
      const sent = await tgSend('sendWidget', {
        chat_id: account.user_id, html: WIDGET_HTML, caption: caption.slice(0, 1024),
        chat_data: stateJson, allow_queries: true,
      })
      if (sent?.message_id) { startLiveWidget(account, pos, sent.message_id, 'widget', keyboard); return }
    } catch (error) {
      console.error('[bot] vijet yuborilmadi, fotoga o‘tamiz:', error.message)
    }
  }
  let sentId = null
  let photoSent = false
  const mt5Buf = mt5ChartBuffer(trade, candles)
  if (mt5Buf) {
    try {
      const sent = await tgSendPhotoFile(account.user_id, mt5Buf, caption, keyboard)
      sentId = sent?.message_id ?? null
      photoSent = Boolean(sentId)
    } catch (error) {
      console.error('[bot] MT5 grafik yuborilmadi, QuickChartga o‘tamiz:', error.message)
    }
  }
  if (!photoSent) {
    try {
      const photo = buildChartUrl(trade, candles)
      const sent = await tgSend('sendPhoto', { chat_id: account.user_id, photo, caption: caption.slice(0, 1024), reply_markup: keyboard })
      sentId = sent?.message_id ?? null
      photoSent = Boolean(sentId)
    } catch {
      try {
        const sent = await tgSend('sendMessage', { chat_id: account.user_id, text: caption, reply_markup: keyboard, disable_web_page_preview: true })
        sentId = sent?.message_id ?? null
      } catch {}
    }
  }
  // Foto-vijdet jonli: har 15 soniyada yangi real grafik bilan tahrirlab turamiz.
  if (photoSent && sentId) startLiveWidget(account, pos, sentId, 'photo', keyboard)
}

// Vijet so‘rovi: data = c/b/r + ticket. Egasi tekshiriladi, buyruq o‘sha hisobga ketadi.
async function findAccountByTicket(userId, ticket) {
  const rows = await listMt5Accounts(userId)
  if (!rows.length) return null
  const map = await getPositionsMap(rows.map((row) => row.id))
  for (const row of rows) {
    const posRow = map.get(row.id)
    const positions = posRow ? parsePositionsJson(posRow.positions) : []
    const pos = positions.find((item) => Number(item.ticket) === ticket)
    if (pos) return { account: row, pos, posRow }
  }
  return null
}

async function handleWidgetQuery(query) {
  const answer = async (payload) => {
    await tgSend('answerWidgetQuery', { widget_query_id: query.id, data: JSON.stringify(payload) }).catch(() => {})
  }
  const match = String(query.data ?? '').match(/^([cbr])(\d{1,20})$/)
  if (!match) return answer({ m: 'Nomaʼlum soʻrov' })
  const [, action, ticketStr] = match
  const ticket = Number(ticketStr)
  const userId = query.from?.id
  const found = userId ? await findAccountByTicket(userId, ticket) : null
  if (action === 'r') {
    if (!found) return answer({ closed: true, m: 'Bitim topilmadi' })
    let candlesMap = {}
    try { candlesMap = found.posRow?.candles ? JSON.parse(found.posRow.candles) : {} } catch {}
    const stateJson = buildWidgetState({
      symbol: found.pos.symbol, side: Number(found.pos.type) === 1 ? 'SELL' : 'BUY', volume: found.pos.volume,
      entry: found.pos.price_open, current: found.pos.price_current, sl: found.pos.sl, tp: found.pos.tp,
      profit: found.pos.profit, ticket, role: found.account.role,
    }, candlesMap?.[found.pos.symbol])
    return answer({ s: JSON.parse(stateJson) })
  }
  if (!found) return answer({ m: 'Hisob topilmadi' })
  if (action === 'b' && found.account.role !== 'trader') return answer({ m: 'XAVFSIZ faqat treyderda' })
  const type = action === 'c' ? 'close_all' : 'breakeven'
  await createCommand(found.account.id, userId, type)
  return answer({ m: type === 'close_all' ? '✅ Yopish buyrugʻi yuborildi' : '✅ XAVFSIZ yuborildi' })
}

async function notifyNewPositions(accountId, positions, candlesMap = {}) {
  if (!BOT_TOKEN || !positions.length) return
  try {
    const account = await getAccountBasic(accountId)
    if (!account) return
    for (const pos of positions) {
      await sendTradeWidget(account, pos, candlesMap?.[pos.symbol]).catch((error) => console.error('[bot] vijdet yuborilmadi:', error.message))
    }
  } catch (error) {
    console.error('[bot] notify xato:', error.message)
  }
}

const APP_PUBLIC_URL = process.env.APP_PUBLIC_URL || 'https://liderfx-copytrade-backend.onrender.com/?v=20261208fix2'
let botOffset = 0
let botPollFailLogAt = 0

async function answerCallback(id, text, alert = false) {
  await tgSend('answerCallbackQuery', { callback_query_id: id, text, show_alert: alert }).catch(() => {})
}

async function handleBotCallback(query) {
  const parsed = parseCommandCallback(query.data)
  const userId = query.from?.id
  if (!parsed) return answerCallback(query.id, 'Noma’lum buyruq')
  const account = userId ? await findAccountForUser(parsed.accountId, userId) : null
  if (!account) return answerCallback(query.id, 'Hisob topilmadi', true)
  const type = commandTypeForAction(parsed.action)
  if (type === 'breakeven' && account.role !== 'trader') {
    return answerCallback(query.id, 'XAVFSIZ faqat treyder uchun', true)
  }
  await createCommand(account.id, userId, type)
  return answerCallback(query.id, type === 'close_all' ? '✅ Yopish buyrug’i yuborildi' : '✅ XAVFSIZ buyrug’i yuborildi')
}

async function handleBotMessage(message) {
  const text = String(message.text ?? '').trim()
  const isStart = text.startsWith('/start')
  if (!isStart && !text.startsWith('/help')) return
  const body = isStart
    ? '👋 LiderFX botga xush kelibsiz!\n\nTreyder bitim ochganda shu yerga grafik-vijdet keladi: ochilish narxi, SL va TP chiziqlari bilan. Tugmalar orqali bitimlarni yopishingiz (SAVE) yoki SLni foydaga ko‘tarishingiz (XAVFSIZ, faqat treyder) mumkin.'
    : 'Yordam: bitim xabaridagi 💾 SAVE — ochiq bitimlarni yopadi, 🛡️ XAVFSIZ — SLni ochilish narxidan tepaga ko‘taradi (faqat treyder). To‘liq boshqaruv — Mini App Portfel bo‘limida.'
  await tgSend('sendMessage', {
    chat_id: message.chat.id,
    text: body,
    reply_markup: { inline_keyboard: [[{ text: '📱 CopyTrade ni ochish', web_app: { url: APP_PUBLIC_URL } }]] },
  }).catch(() => {})
}

async function handleBotUpdate(update) {
  if (update.widget_query) return handleWidgetQuery(update.widget_query)
  if (update.callback_query) return handleBotCallback(update.callback_query)
  if (update.message) return handleBotMessage(update.message)
  return undefined
}

async function botPollLoop() {
  while (true) {
    try {
      const updates = await tgSend('getUpdates', { offset: botOffset, timeout: 25, allowed_updates: ['callback_query', 'message', 'widget_query'] }, 40000)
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

      const { initData } = await readJson(req)
      if (!initData || typeof initData !== 'string') return send(res, 400, { ok: false, error: 'initData kerak' })

      // Maxfiy data faqat serverda; initDataUnsafe ishonchsiz sifatida ishlatilmaydi.
      if (!isValid(initData, BOT_TOKEN, { expiresIn: INIT_DATA_TTL_SECONDS })) {
        return send(res, 401, { ok: false, error: 'Telegram initData yaroqsiz' })
      }

      const parsed = parse(initData)
      const user = parsed.user
      if (!user?.id) return send(res, 401, { ok: false, error: 'Telegram user topilmadi' })

      await upsertUser(
        user.id,
        user.username ?? null,
        user.first_name ?? null,
        user.last_name ?? null,
        user.photo_url ?? null,
        user.language_code ?? null,
      )

      const session = createSession(user.id)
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
      const auth = verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const accounts = await listAccountsForAgent()
      return send(res, 200, { ok: true, accounts, relay: process.env.MT5_RELAY_URL ?? null })
    }

    const agentStatusMatch = url.pathname.match(/^\/api\/agent\/accounts\/([A-Za-z0-9-]+)\/status$/)
    if (req.method === 'POST' && agentStatusMatch) {
      const auth = verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      const status = String(body.status ?? '')
      if (!['pending', 'deployed', 'error', 'stopped'].includes(status)) return send(res, 400, { ok: false, error: 'status yaroqsiz' })
      const balance = Number.isFinite(Number(body.balance)) ? Number(body.balance) : null
      const currency = typeof body.currency === 'string' && body.currency ? body.currency.slice(0, 8) : null
      const updated = await setAccountStatus(agentStatusMatch[1], status, typeof body.message === 'string' ? body.message.slice(0, 500) : null, balance, currency)
      if (!updated) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      return send(res, 200, { ok: true })
    }

    // Agent: hisobdagi jonli ochiq pozitsiyalar (Portfel kartasi uchun). Faqat agent token.
    const agentPositionsMatch = url.pathname.match(/^\/api\/agent\/accounts\/([A-Za-z0-9-]+)\/positions$/)
    if (req.method === 'POST' && agentPositionsMatch) {
      const auth = verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      const positions = cleanPositions(body.positions)
      if (!positions) return send(res, 400, { ok: false, error: 'positions massiv bo‘lishi kerak' })
      const candles = cleanCandles(body.candles)
      const candlesJson = JSON.stringify(candles)
      const numOrNull = (value) => { const n = Number(value); return value != null && Number.isFinite(n) ? n : null }
      const previous = await getPositionsMap([agentPositionsMatch[1]])
      const previousRow = previous.get(agentPositionsMatch[1])
      const previousTickets = previousRow ? new Set(parsePositionsJson(previousRow.positions).map((item) => item.ticket)) : null
      const updated = await setAccountPositions(
        agentPositionsMatch[1], positions,
        numOrNull(body.balance), numOrNull(body.equity), numOrNull(body.profit),
        candlesJson,
      )
      if (!updated) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      // Birinchi yozuv baseline hisoblanadi (eski bitimlarga xabar ketmaydi). Keyingi yangi ticketlar — bot vijdeti.
      if (previousTickets) {
        const fresh = positions.filter((item) => !previousTickets.has(item.ticket))
        if (fresh.length) void notifyNewPositions(agentPositionsMatch[1], fresh, candles)
      }
      return send(res, 200, { ok: true, count: positions.length })
    }

    // Agent: telefondan/botdan kelgan buyruqlar (SAVE / XAVFSIZ). Faqat agent token.
    if (req.method === 'GET' && url.pathname === '/api/agent/commands') {
      const auth = verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const commands = await listPendingCommands(20)
      return send(res, 200, { ok: true, commands })
    }

    const agentCommandResultMatch = url.pathname.match(/^\/api\/agent\/commands\/([A-Za-z0-9-]+)\/result$/)
    if (req.method === 'POST' && agentCommandResultMatch) {
      const auth = verifyAgentToken(req)
      if (!auth.ok) return send(res, auth.code, { ok: false, error: auth.error })
      const body = await readJson(req)
      const status = String(body.status ?? '')
      if (!['done', 'failed'].includes(status)) return send(res, 400, { ok: false, error: 'status yaroqsiz' })
      const updated = await setCommandResult(agentCommandResultMatch[1], status, typeof body.message === 'string' ? body.message.slice(0, 300) : null)
      if (!updated) return send(res, 404, { ok: false, error: 'Buyruq topilmadi' })
      return send(res, 200, { ok: true })
    }

    // Quyidagilar server-issued session talab qiladi.
    const userId = verifySession(req.headers.authorization)

    if (req.method === 'GET' && url.pathname === '/api/mt5/accounts') {
      const rows = await listMt5Accounts(userId)
      const positionsMap = await getPositionsMap(rows.map((row) => row.id))
      const accounts = rows.map((row) => publicAccount(row, positionsMap.get(row.id)))
      return send(res, 200, { ok: true, accounts, agentConfigured: Boolean(MT5_AGENT_TOKEN) })
    }

    // Ilova ichidagi jonli grafik: bitim + uning simvoli M1 shamlar (agent yuborgan).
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
        position: pos, candles: candlesMap?.[pos.symbol] ?? [], updatedAt: row.updated_at,
      })
    }

    // Telefon/bot buyruqlari: SAVE (ochiq bitimlarni yopish), XAVFSIZ (faqat treyder: SLni foydaga).
    if (req.method === 'POST' && url.pathname === '/api/mt5/commands') {
      const body = await readJson(req)
      const type = String(body.type ?? '')
      if (!COMMAND_TYPES.has(type)) return send(res, 400, { ok: false, error: 'type yaroqsiz: close_all yoki breakeven' })
      const account = await findAccountForUser(String(body.accountId ?? ''), userId)
      if (!account) return send(res, 404, { ok: false, error: 'Account topilmadi' })
      if (type === 'breakeven' && account.role !== 'trader') return send(res, 400, { ok: false, error: 'XAVFSIZ faqat treyder hisobida ishlaydi' })
      const command = await createCommand(account.id, userId, type)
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
      const checked = validateAccountInput(body)
      if (!checked.ok) return send(res, 400, { ok: false, error: checked.error })
      const row = await saveMt5Account(userId, checked.value)
      return send(res, 201, { ok: true, account: publicAccount(row) })
    }

    const mt5AccountMatch = url.pathname.match(/^\/api\/mt5\/accounts\/([A-Za-z0-9-]+)$/)
    if (req.method === 'PATCH' && mt5AccountMatch) {
      const body = await readJson(req)
      const hasRole = Object.prototype.hasOwnProperty.call(body, 'role')
      const hasSettings = ['lotMode', 'lotValue', 'maxLot'].some((key) => Object.prototype.hasOwnProperty.call(body, key))
      if (!hasRole && !hasSettings) return send(res, 400, { ok: false, error: 'O‘zgartirish uchun maydon yo‘q' })
      let updated = false
      if (hasRole) {
        const role = String(body.role ?? '')
        if (!['trader', 'copier'].includes(role)) return send(res, 400, { ok: false, error: 'role yaroqsiz' })
        updated = await setMt5AccountRole(userId, mt5AccountMatch[1], role) || updated
      }
      if (hasSettings) {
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
        await putState(userId, key, JSON.stringify(body.value))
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
