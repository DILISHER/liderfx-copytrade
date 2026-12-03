// Own MT5 copy relay scaffold. NO MetaAPI. NO per-user third-party fee.
// Default DRY_RUN + ENABLE_LIVE_TRADING=false. Real broker order logic remains in MQL5 EA.
import http from 'node:http'

const PORT = Number(process.env.PORT || 8791)
const SECRET = process.env.MT5_WEBHOOK_SECRET
const DRY_RUN = process.env.DRY_RUN !== 'false'
const ENABLE_LIVE_TRADING = process.env.ENABLE_LIVE_TRADING === 'true'
const MAX_LOT = Number(process.env.MAX_LOT || 0.1)
const MAX_RISK_PERCENT = Number(process.env.MAX_RISK_PERCENT || 1)
const ALLOWED_SYMBOLS = new Set((process.env.ALLOWED_SYMBOLS || '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean))

if (!SECRET) {
  console.error('MT5_WEBHOOK_SECRET kerak')
  process.exit(1)
}

const queues = new Map()
const seenEvents = new Set()
const settings = new Map()
const COPY_EVENTS = new Set(['opened', 'modified', 'sl_modified', 'tp_modified', 'sl_tp_modified', 'closed'])

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

function readJson(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk; if (body.length > limit) req.destroy() })
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}) } catch { reject(new Error('JSON noto‘g‘ri')) } })
    req.on('error', reject)
  })
}

function queue(userId) {
  if (!queues.has(userId)) queues.set(userId, [])
  return queues.get(userId)
}

function num(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback }

const server = http.createServer(async (req, res) => {
  try {
    if (req.headers['x-mt5-secret'] !== SECRET) return send(res, 401, { ok: false, error: 'unauthorized' })
    const url = new URL(req.url, `http://localhost:${PORT}`)

    if (req.method === 'GET' && url.pathname === '/api/mt5/health') {
      return send(res, 200, { ok: true, dryRun: DRY_RUN, live: ENABLE_LIVE_TRADING && !DRY_RUN, maxLot: MAX_LOT, maxRiskPercent: MAX_RISK_PERCENT })
    }

    if (req.method === 'POST' && url.pathname === '/api/mt5/events') {
      const event = await readJson(req)
      const eventId = String(event.eventId ?? `${event.traderId}:${event.tradeId}:${event.type}:${event.modifiedTime ?? event.time}`)
      if (seenEvents.has(eventId)) return send(res, 200, { ok: true, duplicate: true, queued: 0 })
      seenEvents.add(eventId)

      const symbol = String(event.symbol ?? '').toUpperCase()
      if (ALLOWED_SYMBOLS.size && !ALLOWED_SYMBOLS.has(symbol)) return send(res, 202, { ok: true, queued: 0, filtered: 'symbol' })
      if (!COPY_EVENTS.has(event.type)) return send(res, 202, { ok: true, queued: 0, filtered: 'event' })

      const normalized = {
        ...event,
        eventId,
        traderId: String(event.traderId ?? ''),
        tradeId: String(event.tradeId ?? event.positionId ?? event.orderTicket ?? ''),
        orderTicket: String(event.orderTicket ?? ''),
        positionId: String(event.positionId ?? event.tradeId ?? ''),
        dealTicket: String(event.dealTicket ?? ''),
        symbol,
        side: event.side === 'sell' ? 'sell' : 'buy',
        lot: num(event.lot),
        openTime: event.openTime ?? null,
        openPrice: num(event.openPrice ?? event.price),
        currentPrice: num(event.currentPrice ?? event.price),
        sl: num(event.sl),
        tp: num(event.tp),
        expectedPrice: num(event.expectedPrice ?? event.targetPrice ?? event.tp ?? event.sl),
        modifiedTime: event.modifiedTime ?? event.time ?? new Date().toISOString(),
        balance: num(event.balance),
        equity: num(event.equity),
        source: event.source ?? 'mql5',
      }

      let queued = 0
      for (const [userId, userSettings] of settings) {
        if (userSettings.killSwitch) continue
        if (userId === normalized.traderId) continue
        if (userSettings.mode !== 'auto' && userSettings.mode !== 'manual') continue
        if (!DRY_RUN && !ENABLE_LIVE_TRADING) continue // scaffold: no live forwarding
        queue(userId).push({ ...normalized, recipientSettings: userSettings, dryRun: DRY_RUN, live: ENABLE_LIVE_TRADING && !DRY_RUN })
        queued++
      }

      return send(res, 200, { ok: true, accepted: true, eventId, queued, dryRun: DRY_RUN, live: ENABLE_LIVE_TRADING && !DRY_RUN })
    }

    const queueMatch = url.pathname.match(/^\/api\/mt5\/queue\/([^/]+)$/)
    if (req.method === 'GET' && queueMatch) {
      const userId = decodeURIComponent(queueMatch[1])
      const items = queue(userId)
      return send(res, 200, { ok: true, items, count: items.length })
    }

    const ackMatch = url.pathname.match(/^\/api\/mt5\/ack\/([^/]+)$/)
    if (req.method === 'POST' && ackMatch) {
      const userId = decodeURIComponent(ackMatch[1])
      const body = await readJson(req)
      const ids = new Set((body.eventIds ?? []).map(String))
      const current = queue(userId)
      const next = ids.size ? current.filter((e) => !ids.has(e.eventId)) : []
      queues.set(userId, next)
      return send(res, 200, { ok: true, acked: current.length - next.length, remaining: next.length })
    }

    const settingsMatch = url.pathname.match(/^\/api\/mt5\/settings\/([^/]+)$/)
    if (settingsMatch) {
      const userId = decodeURIComponent(settingsMatch[1])
      if (req.method === 'GET') return send(res, 200, { ok: true, settings: settings.get(userId) ?? null })
      if (req.method === 'PUT') {
        const body = await readJson(req)
        const next = {
          mode: body.mode === 'auto' ? 'auto' : 'manual',
          riskMode: body.riskMode === 'balancePercent' ? 'balancePercent' : 'lot',
          lot: Math.max(0, num(body.lot, 0.01)),
          riskPercent: Math.min(MAX_RISK_PERCENT, Math.max(0, num(body.riskPercent, 0.5))),
          maxLot: Math.min(MAX_LOT, Math.max(0, num(body.maxLot, MAX_LOT))),
          minLot: num(body.minLot, 0.01),
          lotStep: num(body.lotStep, 0.01),
          leverage: num(body.leverage, 1),
          maxSlippage: num(body.maxSlippage, 10),
          maxSpread: num(body.maxSpread, 50),
          copySlTp: body.copySlTp !== false,
          killSwitch: Boolean(body.killSwitch),
          requireManualConfirm: body.requireManualConfirm !== false,
          allowedSymbols: Array.isArray(body.allowedSymbols) ? body.allowedSymbols : [],
          symbolFilter: body.symbolFilter ?? '',
        }
        // Safety clamps; actual broker checks must run in MQL5 too.
        if (next.lot > MAX_LOT) next.lot = MAX_LOT
        if (next.maxLot > MAX_LOT) next.maxLot = MAX_LOT
        if (!settings.has(userId)) settings.set(userId, next)
        else settings.set(userId, next)
        return send(res, 200, { ok: true, settings: next })
      }
    }

    return send(res, 404, { ok: false, error: 'Not found' })
  } catch (error) {
    return send(res, 400, { ok: false, error: error instanceof Error ? error.message : 'Xato' })
  }
})

server.listen(PORT, () => console.log(`Own MT5 relay http://localhost:${PORT} dryRun=${DRY_RUN} live=${ENABLE_LIVE_TRADING && !DRY_RUN}`))
