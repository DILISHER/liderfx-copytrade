// End-to-end dry-run test of the own MT5 relay: settings, lot sizing, dedupe,
// manual confirm, SL/TP modify, close, kill switch, symbol filter, ACK.
// Starts a real server process on an ephemeral port. No real order.
import { spawn } from 'node:child_process'

const SECRET = 'smoke-secret-0123456789'
const child = spawn(process.execPath, ['server/mt5-copy.mjs'], {
  env: {
    ...process.env,
    PORT: '0',
    MT5_WEBHOOK_SECRET: SECRET,
    DRY_RUN: 'true',
    ENABLE_LIVE_TRADING: 'false',
    MAX_LOT: '0.1',
    MAX_RISK_PERCENT: '2',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let base = ''
let stderr = ''
child.stderr.on('data', (chunk) => { stderr += chunk })
child.stdout.on('data', (chunk) => {
  const match = String(chunk).match(/http:\/\/localhost:(\d+)/)
  if (match && !base) base = `http://127.0.0.1:${match[1]}`
})

const started = Date.now()
while (!base) {
  if (child.exitCode !== null) throw new Error(`relay to‘xtadi: ${stderr}`)
  if (Date.now() - started > 10_000) throw new Error('relay 10s ichida ishga tushmadi')
  await new Promise((resolve) => setTimeout(resolve, 50))
}

async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', 'X-MT5-Secret': options.secret ?? SECRET },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  return { status: response.status, data }
}

let passed = 0
function ok(name, condition, detail) {
  if (!condition) {
    console.error(`❌ ${name}`, detail ?? '')
    throw new Error(name)
  }
  passed++
  console.log(`✅ ${name}`)
}

function settings(userId, body) {
  return api(`/api/mt5/settings/${userId}`, { method: 'PUT', body })
}

let tradeSeq = 1000
function tradeId() { return String(++tradeSeq) }

try {
  const health = await api('/api/mt5/health')
  ok('health: dryRun, live emas', health.status === 200 && health.data.dryRun === true && health.data.live === false, health.data)

  const unauthorized = await api('/api/mt5/health', { secret: 'wrong' })
  ok('auth: noto‘g‘ri secret 401', unauthorized.status === 401)

  await settings('userA', { mode: 'auto', riskMode: 'balancePercent', riskPercent: 1, maxLot: 0.1, minLot: 0.01, lotStep: 0.01, maxOpen: 5, copySlTp: true, allowedSymbols: ['EURUSD'] })
  await settings('userB', { mode: 'manual', riskMode: 'lot', lot: 0.02, requireManualConfirm: true })
  await settings('userC', { mode: 'auto', riskMode: 'lot', lot: 0.01, killSwitch: true })
  await settings('userD', { mode: 'auto', riskMode: 'lot', lot: 0.01, allowedSymbols: ['GBPUSD'] })

  // A: 1000 * 1% = $10 risk, 100 pips = $1000/lot -> 0.01 lot.
  const id1 = tradeId()
  const opened = await api('/api/mt5/events', {
    method: 'POST',
    body: { eventId: `open-${id1}`, traderId: 'tm', type: 'opened', tradeId: id1, positionId: id1, symbol: 'EURUSD', side: 'buy', lot: 0.5, openPrice: 1.09, currentPrice: 1.0901, sl: 1.08, tp: 1.1, balance: 1000, spread: 10, openTime: '2026-12-07T10:00:00Z', modifiedTime: '2026-12-07T10:00:00Z' },
  })
  const decisions = opened.data.decisions ?? []
  const aDecision = decisions.find((d) => d.userId === 'userA')
  const bDecision = decisions.find((d) => d.userId === 'userB')
  const cDecision = decisions.find((d) => d.userId === 'userC')
  const dDecision = decisions.find((d) => d.userId === 'userD')
  ok('opened: A avto fill 0.01 lot', aDecision?.filled === 0.01, aDecision)
  ok('opened: B manual pending', bDecision?.pending === true && bDecision?.lot === 0.02, bDecision)
  ok('opened: C kill switch', cDecision?.skipped === 'kill_switch', cDecision)
  ok('opened: D symbol filter', dDecision?.skipped === 'symbol_not_allowed', dDecision)

  const ordersA = await api('/api/mt5/orders/userA')
  const orderA = ordersA.data.orders.find((o) => o.tradeId === id1)
  ok('order A: open, lot 0.01, sl/tp', orderA?.status === 'open' && orderA?.lot === 0.01 && orderA?.sl === 1.08 && orderA?.tp === 1.1, orderA)
  ok('order A: risk hisobi', orderA?.riskMoney === 10, orderA)

  const duplicate = await api('/api/mt5/events', { method: 'POST', body: { eventId: `open-${id1}`, traderId: 'tm', type: 'opened', tradeId: id1, symbol: 'EURUSD' } })
  ok('dedupe: takror event', duplicate.data.duplicate === true && duplicate.data.queued === 0, duplicate.data)

  const confirmed = await api('/api/mt5/confirm/userB', { method: 'POST', body: { eventId: `open-${id1}` } })
  ok('manual: confirm 0.02 lot', confirmed.data.confirmed === true && confirmed.data.order.lot === 0.02, confirmed.data)
  const orderB = (await api('/api/mt5/orders/userB')).data.orders.find((o) => o.tradeId === id1)
  ok('manual: order open', orderB?.status === 'open' && orderB?.lot === 0.02, orderB)

  const modified = await api('/api/mt5/events', {
    method: 'POST',
    body: { eventId: `mod-${id1}`, traderId: 'tm', type: 'sl_tp_modified', tradeId: id1, symbol: 'EURUSD', side: 'buy', lot: 0.5, openPrice: 1.09, currentPrice: 1.0915, sl: 1.085, tp: 1.105, balance: 1000, modifiedTime: '2026-12-07T10:05:00Z' },
  })
  ok('modified: qabul qilindi', modified.status === 200, modified.data)
  const modA = (await api('/api/mt5/orders/userA')).data.orders.find((o) => o.tradeId === id1)
  const modB = (await api('/api/mt5/orders/userB')).data.orders.find((o) => o.tradeId === id1)
  ok('modified: A sl/tp yangilandi', modA?.sl === 1.085 && modA?.tp === 1.105, modA)
  ok('modified: B sl/tp yangilandi', modB?.sl === 1.085 && modB?.tp === 1.105, modB)

  const closed = await api('/api/mt5/events', {
    method: 'POST',
    body: { eventId: `close-${id1}`, traderId: 'tm', type: 'closed', tradeId: id1, symbol: 'EURUSD', side: 'buy', lot: 0.5, openPrice: 1.09, currentPrice: 1.104, balance: 1010, modifiedTime: '2026-12-07T10:30:00Z' },
  })
  ok('closed: qabul qilindi', closed.status === 200, closed.data)
  const closedA = (await api('/api/mt5/orders/userA')).data.orders.find((o) => o.tradeId === id1)
  ok('closed: A yopildi, narx', closedA?.status === 'closed' && closedA?.closePrice === 1.104, closedA)

  // E: maxOpen 1 -> ikkinchi trade skip.
  await settings('userE', { mode: 'auto', riskMode: 'lot', lot: 0.01, maxOpen: 1 })
  const id21 = tradeId()
  const id22 = tradeId()
  const e1 = await api('/api/mt5/events', { method: 'POST', body: { eventId: `open-${id21}`, traderId: 'tm', type: 'opened', tradeId: id21, symbol: 'USDJPY', side: 'buy', lot: 0.1, openPrice: 150, currentPrice: 150.01, sl: 149.5, tp: 151, balance: 1000, modifiedTime: '2026-12-07T11:00:00Z' } })
  const e2 = await api('/api/mt5/events', { method: 'POST', body: { eventId: `open-${id22}`, traderId: 'tm', type: 'opened', tradeId: id22, symbol: 'USDJPY', side: 'buy', lot: 0.1, openPrice: 150, currentPrice: 150.01, sl: 149.5, tp: 151, balance: 1000, modifiedTime: '2026-12-07T11:01:00Z' } })
  const eFirst = (e1.data.decisions ?? []).find((d) => d.userId === 'userE')
  const eSecond = (e2.data.decisions ?? []).find((d) => d.userId === 'userE')
  ok('maxOpen: birinchi fill', eFirst?.filled === 0.01, eFirst)
  ok('maxOpen: ikkinchi skip', eSecond?.skipped === 'max_open', eSecond)

  // F: XAU contract size 100 -> 1000*1% / (2000-1995)*100 = 0.02
  await settings('userF', { mode: 'auto', riskMode: 'balancePercent', riskPercent: 1, maxLot: 0.1, symbolFilter: 'XAU' })
  const id3 = tradeId()
  const f1 = await api('/api/mt5/events', { method: 'POST', body: { eventId: `open-${id3}`, traderId: 'tm', type: 'opened', tradeId: id3, symbol: 'XAUUSD', side: 'buy', lot: 0.2, openPrice: 2000, currentPrice: 2000.5, sl: 1995, tp: 2010, balance: 1000, modifiedTime: '2026-12-07T12:00:00Z' } })
  const fDecision = (f1.data.decisions ?? []).find((d) => d.userId === 'userF')
  ok('XAU: contract 100, lot 0.02', fDecision?.filled === 0.02, fDecision)
  const orderF = (await api('/api/mt5/orders/userF')).data.orders.find((o) => o.tradeId === id3)
  ok('XAU: risk $10', orderF?.riskMoney === 10, orderF)

  const filtered = await api('/api/mt5/events', { method: 'POST', body: { eventId: `eur-filter-${Date.now()}`, traderId: 'tm', type: 'opened', tradeId: '9999', symbol: 'EURUSD', side: 'buy', lot: 0.1, openPrice: 1.1, currentPrice: 1.1, sl: 1.09, balance: 1000, modifiedTime: '2026-12-07T12:30:00Z' } })
  const fFiltered = (filtered.data.decisions ?? []).find((d) => d.userId === 'userF')
  ok('symbolFilter: EURUSD skip', fFiltered?.skipped === 'symbol_filter', fFiltered)

  const queueA = await api('/api/mt5/queue/userA')
  ok('queue: A da eventlar bor', queueA.data.count > 0)
  const ack = await api('/api/mt5/ack/userA', { method: 'POST', body: { eventIds: queueA.data.items.map((i) => i.eventId) } })
  ok('ack: hammasi tozalandi', ack.data.remaining === 0, ack.data)

  const stats = await api('/api/mt5/stats')
  ok('stats: filled/queued/skipped', stats.data.filled >= 4 && stats.data.skipped >= 3, stats.data)

  console.log(`\n✅ MT5 relay smoke: ${passed} ta tekshiruv o‘tdi · DRY_RUN, order yo‘q`)
} finally {
  child.kill('SIGTERM')
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ])
}
