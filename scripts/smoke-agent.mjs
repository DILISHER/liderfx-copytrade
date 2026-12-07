// PC agent smoke test: backend + agent --once --dry-run.
// Tekshiradi: token bilan hisob olinadi, holat "deployed" bo'ladi,
// parol stdoutga ham, diskka ham chiqmaydi.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import fs from 'node:fs'
import path from 'node:path'
import { sign } from '@telegram-apps/init-data-node'

const BOT_TOKEN = '123456:AGENT-TEST'
const SESSION_SECRET = 'agent-integration-secret-0123456789'
const AGENT_TOKEN = 'agent-token-abcdef0123456789'
const PASSWORD = 'SuperSecret!123'
const userId = 555000222
const dir = path.join('/tmp/opencode', `pc-agent-${process.pid}`)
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
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  return { status: response.status, data: await response.json().catch(() => ({})) }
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

function runAgent(extraEnv = {}, args = ['--once', '--dry-run']) {
  return new Promise((resolve) => {
    const env = {
      ...process.env,
      LIDERFX_AGENT_ENV: path.join(dir, 'missing.env'),
      LIDERFX_API_BASE: base,
      MT5_AGENT_TOKEN: AGENT_TOKEN,
      MT5_TERMINALS_DIR: path.join(dir, 'terminals'),
      MT5_TERMINAL: '',
      ...extraEnv,
    }
    const proc = spawn(process.execPath, ['vps/agent.mjs', ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    proc.stdout.on('data', (chunk) => { out += chunk })
    proc.stderr.on('data', (chunk) => { out += chunk })
    proc.on('exit', (code) => resolve({ code, out }))
  })
}

try {
  const initData = sign({ user: { id: userId, first_name: 'Test' } }, BOT_TOKEN, new Date())
  const auth = await api('/api/auth/telegram', { method: 'POST', body: { initData } })
  const session = auth.data.session
  ok('auth: session olindi', auth.status === 200 && session?.length > 20)

  await api('/api/mt5/accounts', {
    method: 'POST',
    session,
    body: { login: '51234567', server: 'Broker-Demo', password: PASSWORD, role: 'copier', accountType: 'demo' },
  })

  const bad = await runAgent({ MT5_AGENT_TOKEN: 'wrong-token' })
  ok('agent: noto‘g‘ri token bilan to‘xtaydi', bad.code !== 0)
  ok('agent: parolni chiqarmaydi (xato)', !bad.out.includes(PASSWORD))

  const run = await runAgent()
  ok('agent: muvaffaqiyatli tugadi', run.code === 0, run.out.slice(-400))
  ok('agent: login ko‘rindi', run.out.includes('51234567'), run.out)
  ok('agent: parol logda yo‘q', !run.out.includes(PASSWORD), run.out)
  ok('agent: dry-run belgisi', run.out.includes('DRY-RUN'), run.out)

  const list = await api('/api/mt5/accounts', { session })
  const account = list.data.accounts[0]
  ok('status: deployed', account.status === 'deployed', account)
  ok('status: sinov izohi', String(account.statusMessage).includes('Sinov'), account)

  const terminalDir = path.join(dir, 'terminals')
  const onDisk = fs.existsSync(terminalDir)
    ? fs.readdirSync(terminalDir, { recursive: true }).map(String).join('|')
    : ''
  ok('disk: parol saqlanmagan', !onDisk.includes(PASSWORD))

  const second = await runAgent()
  ok('agent: qayta ishga tushish xatosiz', second.code === 0, second.out.slice(-300))

  console.log(`\n✅ PC agent smoke: ${passed} ta tekshiruv o‘tdi · parol logga/diskka chiqmadi`)
} finally {
  child.kill('SIGTERM')
  await Promise.race([new Promise((r) => child.once('exit', r)), new Promise((r) => setTimeout(r, 2000))])
  fs.rmSync(dir, { recursive: true, force: true })
}
