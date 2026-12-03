// CopyTrade Mini App backend.
// Node 22+, maxfiy kalitlar faqat env. Real pul/birja API ishlatilmaydi.
import http from 'node:http'
import crypto from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { isValid, parse } from '@telegram-apps/init-data-node'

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

    // Quyidagilar server-issued session talab qiladi.
    const userId = verifySession(req.headers.authorization)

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
