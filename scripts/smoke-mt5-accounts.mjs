// MT5 account linking smoke test: encrypted storage, phone endpoints, agent endpoint.
// Spawns the real backend with SQLite in a temp folder. No real broker call.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import fs from 'node:fs'
import path from 'node:path'
import { sign } from '@telegram-apps/init-data-node'

const BOT_TOKEN = '123456:TEST-TOKEN'
const SESSION_SECRET = 'integration-secret-0123456789'
const AGENT_TOKEN = 'agent-token-0123456789'
const PASSWORD = 'SuperSecret!123'
const NEW_PASSWORD = 'AnotherSecret!456'
const userId = 555000111
const dir = path.join('/tmp/opencode', `mt5-accounts-${process.pid}`)
fs.rmSync(dir, { recursive: true, force: true })
fs.mkdirSync(dir, { recursive: true })
const dbPath = path.join(dir, 'test.sqlite')

function freePort() {
  return new Promise((resolve) => {
    const server = createServer()
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

const port = await freePort()
const child = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    BOT_TOKEN,
    SESSION_SECRET,
    MT5_AGENT_TOKEN: AGENT_TOKEN,
    DATABASE_PATH: dbPath,
    CORS_ORIGIN: 'http://localhost:5173',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let stderr = ''
child.stderr.on('data', (chunk) => { stderr += chunk })
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`backend ishga tushmadi: ${stderr}`)), 10000)
  child.stdout.on('data', (chunk) => {
    if (String(chunk).includes('CopyTrade backend')) { clearTimeout(timer); resolve() }
  })
  child.once('exit', (code) => reject(new Error(`backend to‘xtadi (${code}): ${stderr}`)))
})

const base = `http://127.0.0.1:${port}`
async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.session ? { Authorization: `Bearer ${options.session}` } : {}),
      ...(options.agent ? { 'X-Agent-Token': options.agent } : {}),
    },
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

try {
  const initData = sign({ user: { id: userId, first_name: 'Test', username: 'tester' } }, BOT_TOKEN, new Date())
  const auth = await api('/api/auth/telegram', { method: 'POST', body: { initData } })
  ok('auth: Telegram session', auth.status === 200 && auth.data.session?.length > 20, auth.data)
  const session = auth.data.session

  const created = await api('/api/mt5/accounts', {
    method: 'POST',
    session,
    body: { login: '51234567', server: 'Broker-Demo', password: PASSWORD, role: 'trader', accountType: 'demo' },
  })
  ok('link: account yaratildi', created.status === 201 && created.data.account?.status === 'pending', created.data)
  ok('link: javobda parol yo‘q', !JSON.stringify(created.data).includes(PASSWORD) && !('secret' in (created.data.account ?? {})), created.data)
  ok('link: login niqoblangan', created.data.account.loginMasked === '51****67', created.data.account)

  const list = await api('/api/mt5/accounts', { session })
  ok('list: bitta account', list.data.accounts?.length === 1, list.data)
  ok('list: parol yo‘q', !JSON.stringify(list.data).includes(PASSWORD))
  ok('list: agent holati', list.data.agentConfigured === true, list.data)

  const denied = await api('/api/agent/accounts', { agent: 'wrong-token' })
  ok('agent: noto‘g‘ri token 401', denied.status === 401, denied.data)

  const agent = await api('/api/agent/accounts', { agent: AGENT_TOKEN })
  ok('agent: parol ochiladi', agent.data.accounts?.[0]?.password === PASSWORD, agent.data.accounts?.[0])
  const accountId = agent.data.accounts[0].id

  const status = await api(`/api/agent/accounts/${accountId}/status`, { method: 'POST', agent: AGENT_TOKEN, body: { status: 'deployed', message: 'MT5 terminal ishga tushdi' } })
  ok('agent: status deployed', status.status === 200 && status.data.ok, status.data)
  const after = await api('/api/mt5/accounts', { session })
  ok('list: status yangilandi', after.data.accounts[0].status === 'deployed' && after.data.accounts[0].statusMessage.includes('MT5'), after.data.accounts[0])

  const relink = await api('/api/mt5/accounts', {
    method: 'POST',
    session,
    body: { login: '51234567', server: 'Broker-Demo', password: NEW_PASSWORD, role: 'copier', accountType: 'demo' },
  })
  ok('relink: yangi parol, pending', relink.status === 201 && relink.data.account.status === 'pending', relink.data)
  ok('relink: rol o‘zgarmaydi', relink.data.account.role === 'trader', relink.data)
  const agent2 = await api('/api/agent/accounts', { agent: AGENT_TOKEN })
  ok('relink: agent yangi parolni oladi', agent2.data.accounts?.[0]?.password === NEW_PASSWORD, agent2.data.accounts?.[0])
  ok('relink: bitta yozuv', agent2.data.accounts.length === 1, agent2.data.accounts.length)

  const removed = await api(`/api/mt5/accounts/${accountId}`, { method: 'DELETE', session })
  ok('delete: o‘chirildi', removed.status === 200, removed.data)
  const empty = await api('/api/mt5/accounts', { session })
  ok('delete: ro‘yxat bo‘sh', empty.data.accounts.length === 0, empty.data)

  // Eslab qolingan parol: uzilgandan keyin parolsiz qayta ulash, keyin unutish.
  ok('saved: parol borligi qaytadi, parolsiz', empty.data.savedPasswords?.length === 1 && !JSON.stringify(empty.data).includes(NEW_PASSWORD), empty.data)
  const input = { login: '51234567', server: 'Broker-Demo', password: '', role: 'trader', accountType: 'demo' }
  const again = await api('/api/mt5/accounts', { method: 'POST', session, body: input })
  ok('saved: parolsiz qayta ulandi', again.status === 201, again.data)
  const agent3 = await api('/api/agent/accounts', { agent: AGENT_TOKEN })
  ok('saved: agent eslab qolingan parolni oladi', agent3.data.accounts?.[0]?.password === NEW_PASSWORD)
  await api(`/api/mt5/accounts/${again.data.account.id}`, { method: 'DELETE', session })
  await api('/api/mt5/saved/forget', { method: 'POST', session, body: input })
  const forgotten = await api('/api/mt5/accounts', { method: 'POST', session, body: input })
  ok('saved: unutilgach parolsiz ulanmaydi', forgotten.status === 400, forgotten.data)

  // Treyder tanlash: tanlanmaguncha hech kim; tanlangach o'zgarmaydi.
  const add = (login, role) => api('/api/mt5/accounts', { method: 'POST', session, body: { login, server: 'Broker-Demo', password: PASSWORD, role, accountType: 'demo' } })
  const copier = (await add('60000001', 'copier')).data.account
  const agentFollow = async () => (await api('/api/agent/accounts', { agent: AGENT_TOKEN })).data.accounts.find((x) => x.id === copier.id).followTraderIds
  ok('follow: treyder yo‘q — hech kim', (await agentFollow()).join() === 'none')
  const own = (await add('60000002', 'trader')).data.account
  ok('follow: o‘z treyderi bor, tanlanmagan — hech kim', (await agentFollow()).join() === 'none')
  const other = (await add('60000003', 'trader')).data.account
  const pick = (ids) => api(`/api/mt5/accounts/${copier.id}`, { method: 'PATCH', session, body: { followTraderIds: ids } })
  ok('follow: birinchi tanlov', (await pick([own.id])).status === 200)
  ok('follow: boshqasiga almashtirib bo‘lmaydi', (await pick([other.id])).status === 409)
  ok('follow: bo‘shatib bo‘lmaydi', (await pick([])).status === 409)
  ok('follow: tanlov saqlandi', (await agentFollow()).join() === own.id)

  // O‘suvchi lot: agentga balansga qarab hisoblangan fix lot boradi.
  await api(`/api/mt5/accounts/${copier.id}`, { method: 'PATCH', session, body: { lotMode: 'step', lotValue: 500, maxLot: 5 } })
  await api(`/api/agent/accounts/${copier.id}/positions`, { method: 'POST', agent: AGENT_TOKEN, body: { positions: [], balance: 1750, equity: 1750 } })
  const lotted = (await api('/api/agent/accounts', { agent: AGENT_TOKEN })).data.accounts.find((x) => x.id === copier.id)
  ok('o‘suvchi lot: agentga 0.03 fix', lotted.lotMode === 'fixed' && lotted.lotValue === 0.03, lotted)

  // Bitta bitimni yopish: faqat nusxa bitim, agentga ticket bilan boradi.
  const two = [{ ticket: 501, symbol: 'EURUSD', type: 0, volume: 0.01, price_open: 1.1, price_current: 1.1, sl: 0, tp: 0, profit: 0, magic: 770077, comment: 'LF:9' },
    { ticket: 502, symbol: 'EURUSD', type: 0, volume: 0.01, price_open: 1.1, price_current: 1.1, sl: 0, tp: 0, profit: 0, magic: 0, comment: '' }]
  await api(`/api/agent/accounts/${copier.id}/positions`, { method: 'POST', agent: AGENT_TOKEN, body: { positions: two, balance: 1750, equity: 1750 } })
  const manual = await api('/api/mt5/commands', { method: 'POST', session, body: { accountId: copier.id, type: 'close', ticket: 502 } })
  const one = await api('/api/mt5/commands', { method: 'POST', session, body: { accountId: copier.id, type: 'close', ticket: 501 } })
  const queued = (await api('/api/agent/commands', { agent: AGENT_TOKEN })).data.commands.find((c) => c.id === one.data.command?.id)
  ok('bitta bitim: agentga close_one + ticket, qo‘lda ochilgani rad', manual.status === 400 && queued?.type === 'close_one' && queued?.ticket === 501, { manual: manual.data, queued })
  await api(`/api/agent/commands/${one.data.command.id}/result`, { method: 'POST', agent: AGENT_TOKEN, body: { status: 'done', message: '0 ta bitimga buyruq yuborildi' } })
  const old = (await api(`/api/mt5/commands/${one.data.command.id}`, { session })).data.command
  ok('eski agent javobi muvaffaqiyat deb ko‘rsatilmaydi', old.status === 'failed', old)

  // Grafik ko‘rinishi: treyder tanlaydi, nusxalovchi o‘sha ranglarni ko‘radi.
  const theme = { bg: '#000000', up: '#00ff00', upBody: '#000000', down: '#00ff00', downBody: '#ffffff' }
  const patch = (id, chartTheme) => api(`/api/mt5/accounts/${id}`, { method: 'PATCH', session, body: { chartTheme } })
  ok('grafik: nusxalovchi tanlay olmaydi', (await patch(copier.id, theme)).status === 400)
  ok('grafik: yaroqsiz rang rad', (await patch(own.id, { ...theme, bg: 'qora' })).status === 400)
  ok('grafik: treyder saqlaydi', (await patch(own.id, theme)).status === 200)
  const chart = (await api(`/api/mt5/accounts/${copier.id}/positions/501/chart`, { session })).data
  ok('grafik: nusxalovchiga treyder ranglari', chart.theme?.downBody === '#ffffff' && chart.theme?.up === '#00ff00', chart)

  // Parol bazada ochiq matnda bo‘lmasligi kerak (sqlite + wal + shm).
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${dbPath}${suffix}`
    if (!fs.existsSync(file)) continue
    const raw = fs.readFileSync(file)
    ok(`db${suffix || ''}: parol ochiq emas`, !raw.includes(Buffer.from(PASSWORD)) && !raw.includes(Buffer.from(NEW_PASSWORD)))
  }

  console.log(`\n✅ MT5 account smoke: ${passed} ta tekshiruv o‘tdi · parollar shifrlangan`)
} finally {
  child.kill('SIGTERM')
  await Promise.race([new Promise((r) => child.once('exit', r)), new Promise((r) => setTimeout(r, 2000))])
  fs.rmSync(dir, { recursive: true, force: true })
}
