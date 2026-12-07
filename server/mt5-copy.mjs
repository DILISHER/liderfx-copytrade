// Own MT5 copy relay. NO MetaAPI, NO per-user third-party fee.
// Default DRY_RUN + ENABLE_LIVE_TRADING=false: decisions and fills are simulated,
// real broker orders stay in the MQL5 EA (mql5/CopyTradeBridge.mq5).
import http from 'node:http'
import { pathToFileURL } from 'node:url'

const COPY_EVENTS = new Set(['opened', 'modified', 'sl_modified', 'tp_modified', 'sl_tp_modified', 'closed'])
const DEFAULT_SETTINGS = {
  mode: 'manual',
  riskMode: 'lot',
  lot: 0.01,
  riskPercent: 0.5,
  minLot: 0.01,
  lotStep: 0.01,
  contractSize: 0,
  leverage: 1,
  maxSlippage: 10,
  maxSpread: 50,
  maxOpen: 5,
  copySlTp: true,
  killSwitch: false,
  requireManualConfirm: true,
  allowedSymbols: [],
  symbolFilter: '',
}

function num(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback }
function round(value, digits = 8) { return Number(Number(value).toFixed(digits)) }
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)) }

function contractSizeFor(symbol, settings) {
  if (num(settings.contractSize) > 0) return num(settings.contractSize)
  const s = String(symbol).toUpperCase()
  if (s.startsWith('XAU')) return 100
  if (s.startsWith('XAG')) return 5000
  if (s.includes('BTC') || s.includes('ETH')) return 1
  return 100000 // forex default: 1 lot = 100 000 units
}

// Per-follower lot. Lot mode uses the user's fixed lot; balancePercent uses the
// stop distance and a contract-size estimate (approximation until the EA sends
// symbol metadata: tick value, contract size, currency rate).
export function planLot(event, settings, config) {
  const maxLot = Math.min(num(settings.maxLot, config.maxLot), config.maxLot)
  const minLot = Math.max(num(settings.minLot, 0.01), 0.01)
  const step = Math.max(num(settings.lotStep, 0.01), 0.01)
  const reasons = []

  if (settings.riskMode === 'balancePercent') {
    const balance = num(event.balance, 0)
    if (balance <= 0) return { lot: 0, reason: 'no_balance' }
    const sl = num(event.sl, 0)
    const open = num(event.openPrice, num(event.currentPrice, 0))
    if (sl <= 0 || open <= 0) return { lot: 0, reason: 'no_sl' }
    const distance = Math.abs(open - sl)
    if (distance <= 0) return { lot: 0, reason: 'bad_sl' }
    const riskMoney = balance * (num(settings.riskPercent, 0.5) / 100)
    const riskPerLot = distance * contractSizeFor(event.symbol, settings)
    const raw = riskMoney / riskPerLot
    let lot = Math.floor(raw / step + 1e-9) * step
    lot = round(lot, 2)
    if (lot < minLot - 1e-9) return { lot: 0, reason: 'below_min_lot', raw: round(raw, 4), riskMoney: round(riskMoney, 2), riskPerLot: round(riskPerLot, 2) }
    if (lot > maxLot) { lot = maxLot; reasons.push('capped_max_lot') }
    return { lot, reason: reasons.length ? reasons.join(',') : 'ok', raw: round(raw, 4), riskMoney: round(riskMoney, 2), riskPerLot: round(riskPerLot, 2) }
  }

  let lot = round(num(settings.lot, 0.01), 2)
  if (lot <= 0) return { lot: 0, reason: 'no_lot' }
  if (lot < minLot - 1e-9) return { lot: 0, reason: 'below_min_lot' }
  if (lot > maxLot) { lot = maxLot; reasons.push('capped_max_lot') }
  return { lot, reason: reasons.length ? reasons.join(',') : 'ok' }
}

// Returns null when the event must not reach this follower, otherwise the
// decision the EA will execute (dry-run fills it here).
export function decide(event, settings, openCount, config) {
  if (settings.killSwitch) return { skip: 'kill_switch' }
  if (event.traderId && event.traderId === settings.userId) return { skip: 'self' }
  const symbols = (settings.allowedSymbols || []).map((s) => String(s).toUpperCase())
  if (symbols.length && !symbols.includes(event.symbol)) return { skip: 'symbol_not_allowed' }
  const filter = String(settings.symbolFilter || '').toUpperCase()
  if (filter && !event.symbol.startsWith(filter)) return { skip: 'symbol_filter' }
  if (num(event.spread, 0) > num(settings.maxSpread, 50)) return { skip: 'spread' }
  if (event.type === 'opened' && openCount >= num(settings.maxOpen, 5)) return { skip: 'max_open' }
  if (event.type !== 'opened') return { skip: null, lot: 0, reason: 'update_only' }
  const plan = planLot(event, settings, config)
  if (!plan.lot) return { skip: plan.reason, reason: plan.reason }
  return { skip: null, ...plan }
}

function snapshot(event) {
  return {
    eventId: event.eventId,
    tradeId: event.tradeId,
    symbol: event.symbol,
    side: event.side,
    type: event.type,
    lot: event.lot,
    openPrice: event.openPrice,
    currentPrice: event.currentPrice,
    sl: event.sl,
    tp: event.tp,
    expectedPrice: event.expectedPrice,
    modifiedTime: event.modifiedTime,
  }
}

export function createRelay(options = {}) {
  const config = {
    secret: options.secret ?? process.env.MT5_WEBHOOK_SECRET ?? '',
    dryRun: options.dryRun ?? process.env.DRY_RUN !== 'false',
    enableLive: options.enableLive ?? process.env.ENABLE_LIVE_TRADING === 'true',
    maxLot: num(options.maxLot ?? process.env.MAX_LOT, 0.1),
    maxRiskPercent: num(options.maxRiskPercent ?? process.env.MAX_RISK_PERCENT, 1),
    allowedSymbols: new Set((options.allowedSymbols ?? process.env.ALLOWED_SYMBOLS ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)),
    settleMs: num(options.settleMs, 0),
  }
  if (!config.secret) throw new Error('MT5_WEBHOOK_SECRET kerak')

  const queues = new Map()
  const settings = new Map()
  const orders = new Map() // `${userId}:${tradeId}` -> order
  const seenEvents = new Set()
  const seenOrder = []
  const counters = { events: 0, duplicates: 0, skipped: 0, filled: 0, queued: 0 }
  let pending = Promise.resolve()

  const live = config.enableLive && !config.dryRun

  function userSettings(userId) {
    return settings.get(userId) ?? { ...DEFAULT_SETTINGS, userId }
  }

  function queue(userId) {
    if (!queues.has(userId)) queues.set(userId, [])
    return queues.get(userId)
  }

  function rememberEvent(eventId) {
    if (seenEvents.has(eventId)) return false
    seenEvents.add(eventId)
    seenOrder.push(eventId)
    if (seenOrder.length > 5000) seenEvents.delete(seenOrder.shift())
    return true
  }

  function openCount(userId) {
    let count = 0
    for (const order of orders.values()) {
      if (order.userId === userId && order.status === 'open') count++
    }
    return count
  }

  function ordersOf(userId) {
    return [...orders.values()].filter((o) => o.userId === userId).sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1))
  }

  function findOrder(userId, tradeId) {
    const order = orders.get(`${userId}:${tradeId}`)
    return order && (order.status === 'open' || order.status === 'pending') ? order : null
  }

  function fill(userId, event, decision, user) {
    const key = `${userId}:${event.tradeId}`
    if (orders.has(key)) return orders.get(key)
    const order = {
      userId,
      tradeId: event.tradeId,
      eventId: event.eventId,
      symbol: event.symbol,
      side: event.side,
      sourceLot: round(event.lot),
      lot: decision.lot,
      lotReason: decision.reason,
      riskMoney: decision.riskMoney ?? null,
      status: 'open',
      mode: user.mode,
      copySlTp: !!user.copySlTp,
      openPrice: round(num(event.currentPrice, event.openPrice)),
      sourceOpenPrice: round(event.openPrice),
      expectedPrice: round(event.expectedPrice),
      sl: user.copySlTp ? round(event.sl) : 0,
      tp: user.copySlTp ? round(event.tp) : 0,
      openedAt: new Date().toISOString(),
      modifiedAt: null,
      closedAt: null,
      closePrice: null,
      dryRun: config.dryRun,
      live,
    }
    orders.set(key, order)
    counters.filled++
    queue(userId).push({ ...snapshot(event), copyLot: order.lot, decision: order.lotReason, dryRun: config.dryRun, live, requiresConfirm: false })
    if (queue(userId).length > 200) queue(userId).shift()
    counters.queued++
    return order
  }

  function handleEvent(event) {
    counters.events++
    const headerSymbol = String(event.symbol ?? '').toUpperCase()
    if (config.allowedSymbols.size && !config.allowedSymbols.has(headerSymbol)) return { filtered: 'symbol' }
    if (!COPY_EVENTS.has(event.type)) return { filtered: 'event' }

    let queued = 0
    const decisions = []

    for (const userId of settings.keys()) {
      const user = userSettings(userId)
      if (user.killSwitch) { counters.skipped++; decisions.push({ userId, type: event.type, skipped: 'kill_switch' }); continue }
      if (event.traderId && event.traderId === userId) { decisions.push({ userId, type: event.type, skipped: 'self' }); continue }

      if (event.type === 'closed') {
        const order = findOrder(userId, event.tradeId)
        if (order) {
          order.status = 'closed'
          order.closedAt = new Date().toISOString()
          order.closePrice = round(num(event.currentPrice, event.closePrice))
          order.modifiedAt = order.closedAt
          queue(userId).push({ ...snapshot(event), copyLot: order.lot, decision: 'close', dryRun: config.dryRun, live })
          queued++
          counters.queued++
        }
        decisions.push({ userId, type: 'closed', found: !!order })
        continue
      }

      if (event.type !== 'opened') {
        const order = findOrder(userId, event.tradeId)
        if (!order) { decisions.push({ userId, type: event.type, found: false }); continue }
        if (order.copySlTp) {
          if (event.type !== 'tp_modified') order.sl = round(event.sl)
          if (event.type !== 'sl_modified') order.tp = round(event.tp)
        }
        order.modifiedAt = new Date().toISOString()
        queue(userId).push({ ...snapshot(event), copyLot: order.lot, decision: 'modify', dryRun: config.dryRun, live, copySlTp: order.copySlTp })
        queued++
        counters.queued++
        decisions.push({ userId, type: event.type, found: true })
        continue
      }

      const decision = decide(event, user, openCount(userId), config)
      if (decision.skip) {
        counters.skipped++
        decisions.push({ userId, type: 'opened', skipped: decision.skip, reason: decision.reason ?? decision.skip })
        continue
      }

      if (user.requireManualConfirm && user.mode === 'manual') {
        const key = `${userId}:${event.tradeId}`
        if (!orders.has(key)) {
          orders.set(key, {
            userId, tradeId: event.tradeId, eventId: event.eventId, symbol: event.symbol, side: event.side,
            sourceLot: round(event.lot), lot: decision.lot, lotReason: decision.reason, riskMoney: decision.riskMoney ?? null,
            status: 'pending', mode: 'manual', copySlTp: !!user.copySlTp,
            openPrice: null, sourceOpenPrice: round(event.openPrice), expectedPrice: round(event.expectedPrice),
            sl: round(event.sl), tp: round(event.tp), openedAt: new Date().toISOString(),
            modifiedAt: null, closedAt: null, closePrice: null, dryRun: config.dryRun, live,
          })
        }
        decisions.push({ userId, type: 'opened', pending: true, lot: decision.lot })
        continue
      }

      const order = fill(userId, event, decision, user)
      queued++
      decisions.push({ userId, type: 'opened', filled: order.lot })
    }

    return { queued, decisions }
  }

  async function handle(req, res) {
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    try {
      if (req.headers['x-mt5-secret'] !== config.secret) return send(401, { ok: false, error: 'unauthorized' })
      const url = new URL(req.url, 'http://localhost')

      if (req.method === 'GET' && url.pathname === '/api/mt5/health') {
        return send(200, { ok: true, dryRun: config.dryRun, live, maxLot: config.maxLot, maxRiskPercent: config.maxRiskPercent, events: counters.events, filled: counters.filled })
      }

      if (req.method === 'GET' && url.pathname === '/api/mt5/stats') {
        return send(200, { ok: true, ...counters, users: settings.size, openOrders: [...orders.values()].filter((o) => o.status === 'open').length })
      }

      if (req.method === 'POST' && url.pathname === '/api/mt5/events') {
        const raw = await readJson(req)
        const eventId = String(raw.eventId ?? `${raw.traderId}:${raw.tradeId}:${raw.type}:${raw.modifiedTime ?? raw.time}`)
        if (!rememberEvent(eventId)) { counters.duplicates++; return send(200, { ok: true, duplicate: true, queued: 0 }) }

        const symbol = String(raw.symbol ?? '').toUpperCase()
        if (config.allowedSymbols.size && !config.allowedSymbols.has(symbol)) return send(202, { ok: true, queued: 0, filtered: 'symbol' })
        if (!COPY_EVENTS.has(raw.type)) return send(202, { ok: true, queued: 0, filtered: 'event' })

        const event = {
          ...raw,
          eventId,
          traderId: String(raw.traderId ?? ''),
          tradeId: String(raw.tradeId ?? raw.positionId ?? raw.orderTicket ?? eventId),
          orderTicket: String(raw.orderTicket ?? ''),
          positionId: String(raw.positionId ?? raw.tradeId ?? eventId),
          dealTicket: String(raw.dealTicket ?? ''),
          symbol,
          side: raw.side === 'sell' ? 'sell' : 'buy',
          lot: num(raw.lot),
          openTime: raw.openTime ?? null,
          openPrice: num(raw.openPrice ?? raw.price),
          currentPrice: num(raw.currentPrice ?? raw.price),
          sl: num(raw.sl),
          tp: num(raw.tp),
          expectedPrice: num(raw.expectedPrice ?? raw.targetPrice ?? raw.tp ?? raw.sl),
          modifiedTime: raw.modifiedTime ?? raw.time ?? new Date().toISOString(),
          balance: num(raw.balance),
          equity: num(raw.equity),
          spread: num(raw.spread),
          source: raw.source ?? 'mql5',
        }

        // Keep event handling ordered: two events for the same trade must not race.
        const result = await (pending = pending.then(() => handleEvent(event)).catch((error) => ({ queued: 0, decisions: [], error: error instanceof Error ? error.message : 'event xato' })))
        return send(200, {
          ok: true, accepted: true, eventId,
          queued: result.queued ?? 0,
          decisions: result.decisions ?? [],
          dryRun: config.dryRun, live,
        })
      }

      const ordersMatch = url.pathname.match(/^\/api\/mt5\/orders\/([^/]+)$/)
      if (req.method === 'GET' && ordersMatch) {
        const userId = decodeURIComponent(ordersMatch[1])
        return send(200, { ok: true, orders: ordersOf(userId), count: ordersOf(userId).length })
      }

      const confirmMatch = url.pathname.match(/^\/api\/mt5\/confirm\/([^/]+)$/)
      if (req.method === 'POST' && confirmMatch) {
        const userId = decodeURIComponent(confirmMatch[1])
        const body = await readJson(req)
        const eventId = String(body.eventId ?? '')
        const order = [...orders.values()].find((o) => o.userId === userId && o.status === 'pending' && (o.eventId === eventId || o.tradeId === String(body.tradeId ?? '')))
        if (!order) return send(404, { ok: false, error: 'pending order topilmadi' })
        if (body.approve === false) {
          order.status = 'rejected'
          order.modifiedAt = new Date().toISOString()
          return send(200, { ok: true, rejected: true, order })
        }
        order.status = 'open'
        order.openPrice = order.sourceOpenPrice
        order.openedAt = new Date().toISOString()
        counters.filled++
        queue(userId).push({ eventId: order.eventId, tradeId: order.tradeId, type: 'opened', symbol: order.symbol, side: order.side, lot: order.sourceLot, copyLot: order.lot, decision: order.lotReason, sl: order.sl, tp: order.tp, dryRun: config.dryRun, live, requiresConfirm: false })
        counters.queued++
        return send(200, { ok: true, confirmed: true, order, queued: 1 })
      }

      const queueMatch = url.pathname.match(/^\/api\/mt5\/queue\/([^/]+)$/)
      if (req.method === 'GET' && queueMatch) {
        const userId = decodeURIComponent(queueMatch[1])
        const items = queue(userId)
        return send(200, { ok: true, items, count: items.length })
      }

      const ackMatch = url.pathname.match(/^\/api\/mt5\/ack\/([^/]+)$/)
      if (req.method === 'POST' && ackMatch) {
        const userId = decodeURIComponent(ackMatch[1])
        const body = await readJson(req)
        const ids = new Set((body.eventIds ?? []).map(String))
        const current = queue(userId)
        const next = ids.size ? current.filter((e) => !ids.has(e.eventId)) : []
        queues.set(userId, next)
        return send(200, { ok: true, acked: current.length - next.length, remaining: next.length })
      }

      const settingsMatch = url.pathname.match(/^\/api\/mt5\/settings\/([^/]+)$/)
      if (settingsMatch) {
        const userId = decodeURIComponent(settingsMatch[1])
        if (req.method === 'GET') return send(200, { ok: true, settings: settings.get(userId) ?? null })
        if (req.method === 'PUT' || req.method === 'POST') {
          const body = await readJson(req)
          const next = {
            ...DEFAULT_SETTINGS,
            userId,
            mode: body.mode === 'auto' ? 'auto' : 'manual',
            riskMode: body.riskMode === 'balancePercent' ? 'balancePercent' : 'lot',
            lot: Math.max(0, num(body.lot, 0.01)),
            riskPercent: clamp(num(body.riskPercent, 0.5), 0, config.maxRiskPercent),
            maxLot: clamp(num(body.maxLot, config.maxLot), 0, config.maxLot),
            minLot: Math.max(0, num(body.minLot, 0.01)),
            lotStep: Math.max(0, num(body.lotStep, 0.01)),
            contractSize: Math.max(0, num(body.contractSize, 0)),
            leverage: num(body.leverage, 1),
            maxSlippage: num(body.maxSlippage, 10),
            maxSpread: num(body.maxSpread, 50),
            maxOpen: Math.max(1, num(body.maxOpen, 5)),
            copySlTp: body.copySlTp !== false,
            killSwitch: Boolean(body.killSwitch),
            requireManualConfirm: body.requireManualConfirm !== false,
            allowedSymbols: Array.isArray(body.allowedSymbols) ? body.allowedSymbols.map((s) => String(s).toUpperCase()) : [],
            symbolFilter: String(body.symbolFilter ?? '').toUpperCase(),
          }
          if (next.lot > config.maxLot) next.lot = config.maxLot
          settings.set(userId, next)
          return send(200, { ok: true, settings: next })
        }
      }

      return send(404, { ok: false, error: 'Not found' })
    } catch (error) {
      return send(400, { ok: false, error: error instanceof Error ? error.message : 'Xato' })
    }
  }

  const server = http.createServer((req, res) => { handle(req, res) })

  return {
    server,
    config,
    state: { queues, settings, orders, counters },
    listen(port = num(process.env.PORT, 8791), host = process.env.HOST || undefined) {
      return new Promise((resolve) => server.listen(port, host, () => resolve(server.address().port)))
    },
    close() {
      return new Promise((resolve) => server.close(() => resolve()))
    },
  }
}

function readJson(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk; if (body.length > limit) req.destroy() })
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}) } catch { reject(new Error('JSON noto‘g‘ri')) } })
    req.on('error', reject)
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const relay = createRelay()
  relay.listen().then((port) => {
    console.log(`Own MT5 relay http://localhost:${port} dryRun=${relay.config.dryRun} live=${relay.config.enableLive && !relay.config.dryRun}`)
  })
  const stop = () => relay.close().finally(() => process.exit(0))
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
