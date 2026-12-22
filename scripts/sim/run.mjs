// To'liq demo sinov: haqiqiy server + haqiqiy PC agent + soxta MT5 broker.
// 2 treyder, 10 follower.  Ishga tushirish: node scripts/sim/run.mjs [natija.json]
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { sign } from '@telegram-apps/init-data-node'
import { createBroker } from './broker.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lfx-sim-'))
const BOT_TOKEN = '123456:SIM'
const SESSION_SECRET = 'sim-secret-0123456789-0123456789-abcd'
const MASTER = 'sim-master-agent-token-0123456789'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const freePort = () => new Promise((r) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)) }) })

const broker = createBroker()
const brokerPort = await freePort()
await new Promise((r) => broker.server.listen(brokerPort, '127.0.0.1', r))

// Telegram xabarlari tashqariga chiqmaydi: faqat sanaymiz.
fs.writeFileSync(path.join(tmp, 'no-telegram.mjs'), `const f = globalThis.fetch
let id = 0
globalThis.fetch = (u, o) => String(u).startsWith('https://api.telegram.org')
  ? (process.stdout.write('TG\\n'), Promise.resolve(new Response(JSON.stringify({ ok: true, result: { message_id: ++id } }))))
  : f(u, o)\n`)
const exe = (name, body) => { const f = path.join(tmp, name); fs.writeFileSync(f, body, { mode: 0o755 }); return f }
const python = exe('python', `#!/bin/sh\nexec node ${path.join(import.meta.dirname, 'fake_worker.mjs')}\n`)
fs.mkdirSync(path.join(tmp, 'mt5/config'), { recursive: true })
const appdata = path.join(tmp, 'appdata')
fs.mkdirSync(path.join(appdata, 'MetaQuotes/Terminal/SIM/config'), { recursive: true })
fs.writeFileSync(path.join(appdata, 'MetaQuotes/Terminal/SIM/origin.txt'), path.join(tmp, 'mt5'))
const terminal = exe('mt5/terminal64.exe', '#!/bin/sh\nexec sleep 600\n')

const port = await freePort()
const base = `http://127.0.0.1:${port}`
let telegramCount = 0
const serverLog = []
const server = spawn(process.execPath, ['--import', path.join(tmp, 'no-telegram.mjs'), 'server/index.mjs'], {
  cwd: root,
  env: { ...process.env, PORT: String(port), BOT_TOKEN, SESSION_SECRET, MT5_AGENT_TOKEN: MASTER, DATABASE_URL: '', DATABASE_PATH: path.join(tmp, 'db.sqlite') },
})
server.stdout.on('data', (d) => { telegramCount += String(d).split('TG\n').length - 1 })
server.stderr.on('data', (d) => serverLog.push(String(d)))
for (let i = 0; i < 100; i++) { if (await fetch(`${base}/api/health`).then((r) => r.ok).catch(() => false)) break; await sleep(100) }

async function api(p, { method = 'GET', session, body } = {}) {
  const r = await fetch(`${base}${p}`, { method, headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const data = await r.json().catch(() => ({}))
  return { status: r.status, ...data }
}

const PEOPLE = [
  { key: 'T1', name: 'Treyder Temur', role: 'trader', balance: 10000 },
  { key: 'T2', name: 'Treyder Asror', role: 'trader', balance: 5000 },
  { key: 'F1', role: 'copier', balance: 1000, follow: ['T1'], note: 'proporsional' },
  { key: 'F2', role: 'copier', balance: 5000, follow: ['T2'], note: 'proporsional' },
  { key: 'F3', role: 'copier', balance: 500, follow: ['T1'], note: 'fix 0.02', settings: { lotMode: 'fixed', lotValue: 0.02 } },
  { key: 'F4', role: 'copier', balance: 2000, follow: ['T1'], note: 'foiz 50%, bitimni o‘zi yopadi', settings: { lotMode: 'percent', lotValue: 50 } },
  { key: 'F5', role: 'copier', balance: 10000, follow: ['T1', 'T2'], note: 'ikkala treyder' },
  { key: 'F6', role: 'copier', balance: 10000, follow: ['T1', 'T2'], weights: { T1: 60, T2: 40 }, note: 'basket 60/40' },
  { key: 'F7', role: 'copier', balance: 50, follow: ['T1'], note: 'juda kichik balans' },
  { key: 'F8', role: 'copier', balance: 100000, currency: 'USC', follow: ['T2'], note: 'cent hisob (=$1000)' },
  { key: 'F9', role: 'copier', balance: 3000, follow: ['T1'], note: 'maks. lot 0.10', settings: { maxLot: 0.1 } },
  { key: 'F10', role: 'copier', balance: 1000, follow: ['T1'], note: 'pauza qiladi' },
]
const P = {}
for (const [i, person] of PEOPLE.entries()) {
  const login = String(70000001 + i)
  broker.add(login, person.balance, person.currency || 'USD')
  const initData = sign({ user: { id: 1000 + i, first_name: person.name || person.key } }, BOT_TOKEN, new Date())
  const { session } = await api('/api/auth/telegram', { method: 'POST', body: { initData } })
  const created = await api('/api/mt5/accounts', { method: 'POST', session, body: { login, server: 'Sim-Demo', password: 'sim-pass-1', role: person.role, accountType: 'demo' } })
  if (!created.account) throw new Error(`${person.key}: ${created.error}`)
  P[person.key] = { ...person, login, session, id: created.account.id }
}
const followers = PEOPLE.filter((p) => p.role === 'copier').map((p) => P[p.key])
for (const f of followers) {
  const body = { followTraderIds: f.follow.map((k) => P[k].id), lotMode: 'proportional', lotValue: 0, maxLot: 5, ...f.settings }
  if (f.weights) body.followWeights = Object.fromEntries(Object.entries(f.weights).map(([k, v]) => [P[k].id, v]))
  const r = await api(`/api/mt5/accounts/${f.id}`, { method: 'PATCH', session: f.session, body })
  if (!r.ok) throw new Error(`${f.key}: ${r.error}`)
}

const agentLog = []
let agent
const startAgent = () => {
  agent = spawn(process.execPath, ['vps/agent.mjs'], {
    cwd: root, detached: true,
    env: { ...process.env, LIDERFX_API_BASE: base, MT5_AGENT_TOKEN: MASTER, APPDATA: appdata, MT5_PYTHON: python, MT5_TERMINAL: terminal, MT5_TERMINALS_DIR: path.join(tmp, 'terminals'), LIDERFX_AGENT_ENV: path.join(tmp, 'agent.env'), LIDERFX_POLL_MS: '700', SIM_BROKER: `http://127.0.0.1:${brokerPort}` },
  })
  agent.stdout.on('data', (d) => agentLog.push(String(d)))
  agent.stderr.on('data', (d) => agentLog.push(String(d)))
}
const stopAgent = async () => { try { process.kill(-agent.pid, 'SIGKILL') } catch {} await sleep(400) }
startAgent()
const ready = () => (agentLog.join('').match(/copy engine tayyor/g) || []).length
for (let i = 0; i < 200 && ready() < 12; i++) await sleep(100)
if (ready() < 12) fs.writeFileSync('/tmp/agent-fail.log', agentLog.join(''))
if (ready() < 12) throw new Error(`workerlar tayyor emas: ${ready()}\n${agentLog.join('').slice(-2000)}`)

const WAIT = 1600 + 3 * Number(process.env.SIM_LATENCY || 0)
const checks = []
const snapshot = () => Object.fromEntries(followers.map((f) => [f.key, broker.accounts.get(f.login).positions.map((p) => ({ symbol: p.symbol, lot: p.volume, from: p.comment, sl: p.sl, tp: p.tp }))]))
const lots = (key, symbol) => broker.accounts.get(P[key].login).positions.filter((p) => p.symbol === symbol).map((p) => p.volume)
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail: String(detail) })
const opensSince = (t) => broker.log.filter((e) => e.at >= t && e.action === 'open' && e.comment).length
const tOpen = (key, order) => broker.open(P[key].login, order)
const snapshots = {}

// 1) T1 EURUSD BUY 1.00, SL/TP bilan
const a = tOpen('T1', { symbol: 'EURUSD', side: 'buy', volume: 1, sl: 1.095, tp: 1.11 })
await sleep(WAIT)
snapshots['1. T1 EURUSD BUY 1.00'] = snapshot()
for (const [k, want] of Object.entries({ F1: 0.1, F3: 0.02, F4: 0.5, F5: 1, F6: 0.6, F7: 0.01, F9: 0.1, F10: 0.1 })) check(`${k} lot ${want}`, lots(k, 'EURUSD')[0] === want, lots(k, 'EURUSD').join(','))
// 2) T2 GBPUSD BUY 0.50 — ikki treyder bir vaqtda ochiq
const t2 = Date.now()
const b = tOpen('T2', { symbol: 'GBPUSD', side: 'buy', volume: 0.5, sl: 1.295, tp: 1.32 })
await sleep(WAIT * 2)
snapshots['2. T2 GBPUSD BUY 0.50'] = snapshot()
for (const [k, want] of Object.entries({ F2: 0.5, F5: 1, F6: 0.4, F8: 0.1 })) check(`${k} GBPUSD lot ${want}`, lots(k, 'GBPUSD')[0] === want, lots(k, 'GBPUSD').join(','))
check('ikki treyderli followerda ochib-yopish takrorlanmaydi', opensSince(t2) <= 4, `${opensSince(t2)} ta ochilish (kutilgan 4)`)
check('F5 da ikkala nusxa ochiq', lots('F5', 'EURUSD').length === 1 && lots('F5', 'GBPUSD').length === 1)
// 3) T1 SL ni foydaga suradi
a.sl = 1.101; broker.setPrice('EURUSD', 1.104)
await sleep(WAIT)
check('SL o‘zgarishi followerlarga o‘tadi', ['F1', 'F3', 'F9'].every((k) => broker.accounts.get(P[k].login).positions.some((p) => p.sl === 1.101)))
// 4) F4 nusxani o‘zi yopadi
const own = broker.accounts.get(P.F4.login).positions.find((p) => p.symbol === 'EURUSD')
if (own) broker.close(P.F4.login, own.ticket)
await sleep(WAIT)
check('F4 o‘zi yopgan nusxa qayta ochilmaydi', lots('F4', 'EURUSD').length === 0)
// 5) Agent qayta ishga tushadi (kompyuter o‘chib-yongandek)
await stopAgent()
const t5 = Date.now(); startAgent()
await sleep(5000)
check('agent qayta yonganda dublikat ochilmaydi va nusxa yopilmaydi', broker.log.filter((e) => e.at >= t5 && e.comment).length === 0, `${broker.log.filter((e) => e.at >= t5 && e.comment).length} ta ortiqcha amal`)
// 6) F10 pauza, T1 TP ga yetadi
await api(`/api/mt5/accounts/${P.F10.id}`, { method: 'PATCH', session: P.F10.session, body: { paused: true } })
await sleep(WAIT)
broker.setPrice('EURUSD', 1.111)
await sleep(WAIT)
snapshots['3. EURUSD TP'] = snapshot()
check('TP: barcha EURUSD nusxalar yopildi', followers.every((f) => lots(f.key, 'EURUSD').length === 0), followers.filter((f) => lots(f.key, 'EURUSD').length).map((f) => f.key).join(','))
// 7) T2 SL uriladi
broker.setPrice('GBPUSD', 1.294)
await sleep(WAIT)
check('SL: barcha GBPUSD nusxalar yopildi', followers.every((f) => lots(f.key, 'GBPUSD').length === 0))
await api(`/api/mt5/accounts/${P.F10.id}`, { method: 'PATCH', session: P.F10.session, body: { paused: false } })
await sleep(WAIT)
// 8) Oltin SELL, treyder qo‘lda yopadi
const g = tOpen('T1', { symbol: 'XAUUSD', side: 'sell', volume: 0.5, sl: 3010, tp: 2970 })
await sleep(WAIT)
snapshots['4. T1 XAUUSD SELL 0.50'] = snapshot()
// 9) Pauzada treyder yopsa
await api(`/api/mt5/accounts/${P.F10.id}`, { method: 'PATCH', session: P.F10.session, body: { paused: true } })
await sleep(WAIT)
broker.setPrice('XAUUSD', 2985); broker.close(P.T1.login, g.ticket)
await sleep(WAIT)
const stuck = lots('F10', 'XAUUSD').length
check('pauza qoidasi: nusxa o‘zgarmaydi, treyder yopsa ham ochiq qoladi', stuck === 1)
await api(`/api/mt5/accounts/${P.F10.id}`, { method: 'PATCH', session: P.F10.session, body: { paused: false } })
await sleep(WAIT)
check('pauza olingach qolgan nusxa yopiladi', lots('F10', 'XAUUSD').length === 0)
// 10) Yana bir nechta bitim (statistika uchun)
for (const [key, symbol, side, volume, move] of [['T1', 'EURUSD', 'sell', 0.8, -0.003], ['T2', 'XAUUSD', 'buy', 0.2, 8], ['T1', 'GBPUSD', 'buy', 0.6, -0.004], ['T2', 'EURUSD', 'buy', 0.3, 0.005]]) {
  const pos = tOpen(key, { symbol, side, volume })
  await sleep(WAIT)
  broker.setPrice(symbol, +(broker.prices[symbol] + move).toFixed(5))
  broker.close(P[key].login, pos.ticket)
  await sleep(WAIT)
}
check('yakunda ochiq nusxa qolmagan', followers.every((f) => broker.accounts.get(f.login).positions.length === 0))
await sleep(3500)

// Hisobot: server tarixi (ilovadagi Statistika/Jurnal shu ma'lumotdan chiqadi)
const report = []
const historyByKey = {}
for (const person of PEOPLE) {
  const p = P[person.key]
  const acc = broker.accounts.get(p.login)
  const { trades = [] } = await api(`/api/mt5/history?accountId=${p.id}&limit=500`, { session: p.session })
  historyByKey[person.key] = trades
  const truth = broker.log.filter((e) => e.login === p.login && e.action === 'close')
  const unit = person.currency === 'USC' ? 0.01 : 1
  const pnl = trades.map((t) => t.profit * unit)
  const wins = pnl.filter((v) => v > 0).length
  const gw = pnl.filter((v) => v > 0).reduce((s, v) => s + v, 0)
  const gl = -pnl.filter((v) => v < 0).reduce((s, v) => s + v, 0)
  let cum = 0, peak = 0, dd = 0
  for (const t of [...trades].sort((x, y) => x.closeTime - y.closeTime)) { cum += t.profit * unit; peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum) }
  report.push({ key: person.key, note: person.note || person.name, start: person.balance * unit, end: +(acc.balance * unit).toFixed(2), trades: trades.length, real: truth.length, win: trades.length ? Math.round((wins / trades.length) * 100) : 0, net: +cum.toFixed(2), pf: gl ? +(gw / gl).toFixed(2) : null, dd: +dd.toFixed(2) })
  check(`${person.key} tarix to‘liq`, trades.length === truth.length, `serverda ${trades.length}, brokerda ${truth.length}`)
}
const journal = [['ct_trade_notes_v1', { [`${P.F1.id}:1`]: 'sinov izohi' }]]
for (const [key, value] of journal) {
  const put = await api(`/api/state/${key}`, { method: 'PUT', session: P.F1.session, body: { value } })
  const got = await api(`/api/state/${key}`, { session: P.F1.session })
  check('jurnal izohi serverda saqlanadi', put.ok && JSON.stringify(got.value) === JSON.stringify(value), put.error || '')
}
const foreign = await api(`/api/mt5/history?accountId=${P.F2.id}`, { session: P.F1.session })
check('birov hisobining tarixini ko‘rib bo‘lmaydi', foreign.status === 404)

const dup = broker.log.filter((e) => e.action === 'open' && e.comment).map((e) => `${e.login}:${e.comment}`)
check('bitta treyder bitimi bitta followerda ikki marta ochilmagan', new Set(dup).size === dup.length, `${dup.length - new Set(dup).size} ta dublikat`)
if (process.env.SIM_AGENT_LOG) fs.writeFileSync(process.env.SIM_AGENT_LOG, agentLog.join(''))
await stopAgent(); server.kill(); broker.server.close()
const out = { history: historyByKey, checks, report, snapshots, telegram: telegramCount, serverErrors: serverLog.filter((l) => !/ExperimentalWarning|trace-warnings/.test(l)).join('').slice(0, 1500), logins: Object.fromEntries(Object.values(P).map((p) => [p.login, p.key])), events: broker.log }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
fs.rmSync(tmp, { recursive: true, force: true })
for (const c of checks) if (!c.ok) console.log('XATO:', c.name, '|', c.detail)
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} tekshiruv o‘tdi`)
console.table(report)
process.exit(0)
