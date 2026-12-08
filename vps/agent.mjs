// LiderFX PC agent.
//
// Vazifasi: backenddan telefonda ulangan MT5 hisoblarni olib, har biri uchun
// alohida (portable) MT5 terminalni ishga tushirish va holatini backendga
// yuborish. Shu bilan telefon-only oqim ishlaydi: foydalanuvchi kompyuterga
// tegmaydi, kompyuter esa "mini-VPS" bo'lib turadi.
//
// Muhim: parol faqat jarayon xotirasida va terminalga uzatiladigan argumentda
// bo'ladi. Faylga, logga va backend javobiga yozilmaydi.
//
// Ishlatish:
//   MT5_AGENT_TOKEN=... node vps/agent.mjs
//   node vps/agent.mjs --once --dry-run     (sinov: terminal ochilmaydi)

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

const DEFAULT_API = 'https://liderfx-copytrade-backend.onrender.com'

function loadEnvFile() {
  const base = process.env.LOCALAPPDATA || process.env.APPDATA || os.homedir()
  const file = process.env.LIDERFX_AGENT_ENV || path.join(base, 'LiderFX', 'agent.env')
  if (!fs.existsSync(file)) return file
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!match) continue
    if (process.env[match[1]] === undefined) process.env[match[1]] = match[2]
  }
  return file
}

const envFile = loadEnvFile()
const args = process.argv.slice(2)
const ONCE = args.includes('--once')
const DRY = args.includes('--dry-run') || process.env.LIDERFX_DRY_LAUNCH === '1'
const API_BASE = (process.env.LIDERFX_API_BASE || DEFAULT_API).replace(/\/+$/, '')
const TOKEN = process.env.MT5_AGENT_TOKEN || ''
const TERMINAL = process.env.MT5_TERMINAL || ''
const POLL_MS = Number(process.env.LIDERFX_POLL_MS || 15000)
const KEEP_ALIVE = process.env.LIDERFX_KEEP_ALIVE !== '0'
const SINGLE = process.env.MT5_SINGLE === '1'
const TERMINALS_DIR = process.env.MT5_TERMINALS_DIR ||
  path.join(process.env.LOCALAPPDATA || process.env.APPDATA || os.homedir(), 'LiderFX', 'terminals')

const running = new Map() // accountId -> { child, login, startedAt }
const lastAttempt = new Map() // accountId -> timestamp (qayta urinish cooldown)
const LOCK_FILE = path.join(path.dirname(envFile), 'agent.lock')

function processAlive(pid) {
  try { process.kill(pid, 0); return true } catch { return false }
}

// Ikki nusxa (qo'lda + avtostart) bir vaqtda terminal ochmasligi uchun.
function acquireLock() {
  try {
    const pid = Number(fs.readFileSync(LOCK_FILE, 'utf8').trim())
    if (pid && pid !== process.pid && processAlive(pid)) return pid
  } catch {}
  fs.mkdirSync(path.dirname(LOCK_FILE), { recursive: true })
  fs.writeFileSync(LOCK_FILE, String(process.pid))
  return 0
}

function releaseLock() {
  try {
    if (Number(fs.readFileSync(LOCK_FILE, 'utf8').trim()) === process.pid) fs.rmSync(LOCK_FILE, { force: true })
  } catch {}
}

function log(...parts) {
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19)
  console.log(`[${stamp}]`, ...parts)
}

async function api(pathname, options = {}) {
  const response = await fetch(`${API_BASE}${pathname}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Agent-Token': TOKEN,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${response.status}`)
  }
  return data
}

async function reportStatus(id, status, message) {
  try {
    await api(`/api/agent/accounts/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: { status, message },
    })
  } catch (error) {
    log(`  status yuborilmadi (${status}):`, error.message)
  }
}

function terminalExe(dir) {
  const name = process.platform === 'win32' ? 'terminal64.exe' : 'terminal64.exe'
  return path.join(dir, name)
}

function seedServers(target) {
  const configDir = path.join(target, 'config')
  const destination = path.join(configDir, 'servers.dat')
  if (fs.existsSync(destination)) return true
  const base = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'MetaQuotes', 'Terminal')
  let best = null
  try {
    for (const dir of fs.readdirSync(base)) {
      const candidate = path.join(base, dir, 'config', 'servers.dat')
      if (!fs.existsSync(candidate)) continue
      const modified = fs.statSync(candidate).mtimeMs
      if (!best || modified > best.modified) best = { file: candidate, modified }
    }
  } catch {}
  if (!best) return false
  fs.mkdirSync(configDir, { recursive: true })
  fs.copyFileSync(best.file, destination)
  return true
}

function prepareTerminal(account) {
  // Har bir hisob uchun alohida nusxa: MT5 /portable rejimida ma'lumotni
  // terminal yonida saqlaydi, shuning uchun bitta papkani bo'lishib bo'lmaydi.
  const target = path.join(TERMINALS_DIR, account.id)
  const exe = terminalExe(target)
  if (fs.existsSync(exe)) { seedServers(target); return exe }

  if (!TERMINAL) {
    throw new Error('MT5_TERMINAL ko‘rsatilmagan (terminal64.exe yo‘li)')
  }
  if (!fs.existsSync(TERMINAL)) {
    throw new Error(`terminal64.exe topilmadi: ${TERMINAL}`)
  }
  const sourceDir = path.dirname(TERMINAL)
  log(`  terminal nusxasi yaratilmoqda: ${target}`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.cpSync(sourceDir, target, { recursive: true, dereference: true })
  if (!fs.existsSync(terminalExe(target))) {
    throw new Error(`nusxa ichida terminal64.exe yo‘q: ${target}`)
  }
  seedServers(target)
  return terminalExe(target)
}

function launch(account) {
  const exe = DRY ? terminalExe(path.join(TERMINALS_DIR, account.id)) : prepareTerminal(account)
  const argv = [
    '/portable',
    `/login:${account.login}`,
    `/password:${account.password}`,
    `/server:${account.server}`,
  ]

  if (DRY) {
    log(`  (dry-run) ishga tushirilardi: ${exe} /portable /login:${account.login} /server:${account.server}`)
    return { child: null, login: account.login, startedAt: Date.now() }
  }

  const child = spawn(exe, argv, {
    cwd: path.dirname(exe),
    detached: false,
    stdio: 'ignore',
    windowsHide: false,
  })
  child.on('exit', (code) => {
    log(`  terminal yopildi (account ${account.login}), kod ${code}`)
    running.delete(account.id)
  })
  child.on('error', (error) => {
    log(`  terminal ishga tushmadi (account ${account.login}):`, error.message)
    running.delete(account.id)
  })
  return { child, login: account.login, startedAt: Date.now() }
}

async function sync() {
  const data = await api('/api/agent/accounts')
  const accounts = Array.isArray(data.accounts) ? data.accounts : []
  log(`backend: ${accounts.length} ta hisob`)

  const seen = new Set()
  for (const account of accounts) {
    seen.add(account.id)
    if (!account.password) {
      log(`  ${account.login}: parol ochilmadi, o‘tkazib yuborildi`)
      await reportStatus(account.id, 'error', 'Parolni ochib bo‘lmadi (kalit o‘zgargan?)')
      continue
    }
    if (running.has(account.id)) {
      log(`  ${account.login}: allaqachon ishlayapti`)
      continue
    }
    // Terminal yopilib qolgan bo'lsa, qayta ochamiz (lekin tez-tez emas).
    const last = lastAttempt.get(account.id) || 0
    if (Date.now() - last < 60000) continue
    lastAttempt.set(account.id, Date.now())
    log(`  ${account.login} (${account.role}, ${account.accountType}): ishga tushirilmoqda`)
    try {
      const useSingle = SINGLE && accounts.length === 1 && Boolean(TERMINAL)
      let terminalPath = ''
      let handle = null

      if (useSingle) {
        log(`  ${account.login}: mavjud MT5 bilan ishlaymiz (nusxa ochilmaydi)`)
        handle = launchDirect(account)
        terminalPath = TERMINAL
      } else {
        handle = launch(account)
        terminalPath = handle.child ? terminalExe(path.join(TERMINALS_DIR, account.id)) : ''
      }
      running.set(account.id, handle)
      if (DRY) {
        await reportStatus(account.id, 'deployed', 'Sinov rejimi: terminal ochilmadi')
        continue
      }
      log(`  ${account.login}: terminal tekshirilmoqda...`)
      const check = await verifyAccount(account, terminalPath, useSingle ? '0' : '1')
      if (check && check.ok) {
        const info = check.account || {}
        await reportStatus(account.id, 'deployed', `MT5 ulandi · ${info.login} · ${info.currency} ${Math.round(Number(info.balance) || 0)}${info.trade_allowed ? '' : ' · savdo yopiq'}`)
        log(`  ${account.login}: tasdiqlandi (${info.currency} ${info.balance}, trade_allowed=${info.trade_allowed})`)
      } else {
        const message = check ? check.error || 'terminal tasdiqlanmadi' : 'Python yo‘q, tasdiqlash o‘tkazib yuborildi'
        await reportStatus(account.id, check ? 'error' : 'deployed', `MT5: ${message}`)
        log(`  ${account.login}: ${message}`)
      }
    } catch (error) {
      log(`  ${account.login}: xato —`, error.message)
      await reportStatus(account.id, 'error', error.message.slice(0, 300))
    }
  }

  // Telefonda o'chirilgan hisoblarning terminalini yopamiz.
  for (const [id, handle] of running) {
    if (seen.has(id)) continue
    log(`  hisob o‘chirilgan, terminal yopilmoqda: ${handle.login}`)
    try { handle.child?.kill() } catch {}
    running.delete(id)
  }
}


function argValue(name) {
  const index = args.indexOf(name)
  return index >= 0 ? (args[index + 1] ?? '') : null
}

function findPython() {
  const candidates = [
    process.env.MT5_PYTHON,
    'python',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python312', 'python.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Python312', 'python.exe'),
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (candidate === 'python') return candidate
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

async function runTestOrder(which) {
  const data = await api('/api/agent/accounts')
  const accounts = Array.isArray(data.accounts) ? data.accounts : []
  let account = null
  if (which && which !== 'auto') {
    account = accounts.find((item) => String(item.login) === String(which)) || null
  } else {
    account = accounts.find((item) => item.role === 'copier') || accounts[0] || null
  }
  if (!account) {
    log('Hisob topilmadi. Avval telefonda MT5 hisobni ulang.')
    process.exit(1)
  }

  const portableExe = terminalExe(path.join(TERMINALS_DIR, account.id))
  const terminal = (SINGLE || !fs.existsSync(portableExe)) ? TERMINAL : portableExe
  const python = findPython()
  if (!python) {
    log('Python topilmadi. windows\\7-PYTHON.bat ni ishga tushiring.')
    process.exit(1)
  }

  log(`Sinov orderi: ${account.login} (${account.role}, ${account.accountType})`)
  log(`Python: ${python}`)
  log(`Terminal: ${terminal || '(avtomatik)'}`)
  log('Order yuborilmoqda... (0.01 lot)')

  const child = spawn(python, ['-u', path.join(process.cwd(), 'vps', 'mt5_worker.py')], {
    env: {
      ...process.env,
      MT5_LOGIN: String(account.login),
      MT5_PASSWORD: account.password || '',
      MT5_SERVER: account.server,
      MT5_TERMINAL: terminal || '',
      MT5_PORTABLE: SINGLE ? '0' : '1',
      WORKER_ACTION: 'test-order',
      MT5_SYMBOL: process.env.MT5_SYMBOL || 'EURUSD',
      MT5_LOT: process.env.MT5_LOT || '0.01',
    },
    stdio: 'inherit',
  })
  const code = await new Promise((resolve) => child.on('exit', resolve))
  log(code === 0 ? 'Sinov orderi yuborildi (yuqoridagi JSON).' : `Worker xato bilan tugadi (kod ${code}).`)
  process.exit(code === 0 ? 0 : 1)
}


function runPythonAccountCheck(account, terminalPath, portable = '1') {
  const python = findPython()
  if (!python) return Promise.resolve(null)
  return new Promise((resolve) => {
    const child = spawn(python, ['-u', path.join(process.cwd(), 'vps', 'mt5_worker.py')], {
      env: {
        ...process.env,
        MT5_LOGIN: String(account.login),
        MT5_PASSWORD: account.password || '',
        MT5_SERVER: account.server,
        MT5_TERMINAL: terminalPath || '',
        MT5_PORTABLE: portable,
        WORKER_ACTION: 'account',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    child.stdout.on('data', (chunk) => { out += chunk })
    const timer = setTimeout(() => {
      try { child.kill() } catch {}
      resolve({ ok: false, error: 'terminal 90 soniyada javob bermadi' })
    }, 90000)
    child.on('exit', () => {
      clearTimeout(timer)
      const lines = out.trim().split(/\r?\n/).filter(Boolean)
      try { resolve(JSON.parse(lines[lines.length - 1])) } catch { resolve({ ok: false, error: 'javob o‘qilmadi' }) }
    })
  })
}

function launchDirect(account) {
  if (!TERMINAL) throw new Error('MT5_TERMINAL ko‘rsatilmagan')
  const child = spawn(TERMINAL, [
    `/login:${account.login}`,
    `/password:${account.password}`,
    `/server:${account.server}`,
  ], {
    cwd: path.dirname(TERMINAL),
    detached: false,
    stdio: 'ignore',
    windowsHide: false,
  })
  child.on('exit', (code) => {
    log(`  terminal yopildi (account ${account.login}), kod ${code}`)
    running.delete(account.id)
  })
  child.on('error', (error) => {
    log(`  terminal ishga tushmadi (account ${account.login}):`, error.message)
    running.delete(account.id)
  })
  return { child, login: account.login, startedAt: Date.now() }
}

async function verifyAccount(account, terminalPath, portable = '1') {
  let last = null
  for (let attempt = 1; attempt <= 4; attempt++) {
    const result = await runPythonAccountCheck(account, terminalPath, portable)
    if (!result) return null
    if (result.ok) return result
    last = result
    if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 8000))
  }
  return last || { ok: false, error: 'terminal tasdiqlanmadi' }
}

async function main() {
  if (!TOKEN) {
    console.error('MT5_AGENT_TOKEN yo‘q. Render env dagi token bilan bir xil bo‘lishi kerak.')
    console.error(`Env fayli: ${envFile}`)
    process.exit(1)
  }
  log('LiderFX PC agent')
  log(`API: ${API_BASE}`)
  log(`Rejim: ${DRY ? 'DRY-RUN (terminal ochilmaydi)' : 'HAQIQIY'}`)
  log(`Terminallar papkasi: ${TERMINALS_DIR}`)
  if (ONCE) log('Bir marta ishlaydi (--once)')

  const testOrder = args.includes('--test-order') ? (argValue('--test-order') || 'auto') : null
  if (testOrder) {
    await runTestOrder(testOrder)
    return
  }

  if (!ONCE) {
    const other = acquireLock()
    if (other) {
      log(`Agent allaqachon ishlayapti (PID ${other}). Ikkinchi nusxa kerak emas.`)
      process.exit(0)
    }
  }

  let stopping = false
  let failures = 0
  let lastError = ''
  const stop = (signal) => {
    if (stopping) return
    stopping = true
    log(`${signal}: to‘xtatilmoqda...`)
    for (const [, handle] of running) {
      try { handle.child?.kill() } catch {}
    }
    releaseLock()
    process.exit(0)
  }
  process.on('SIGINT', () => stop('SIGINT'))
  process.on('SIGTERM', () => stop('SIGTERM'))

  do {
    try {
      await sync()
      failures = 0
      lastError = ''
    } catch (error) {
      failures++
      lastError = error.message
      log('sync xatosi:', error.message)
      if (ONCE) process.exit(1)
      if (failures >= 3) {
        log('3 marta ketma-ket xato. Token yoki internetni tekshiring.')
        process.exit(1)
      }
    }
    if (ONCE || stopping) break
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  } while (!stopping)

  releaseLock()
  if (KEEP_ALIVE && !ONCE && !DRY) {
    log('Terminallar ochiq. Bu oynani yopmang. To‘xtatish: Ctrl+C')
  }
}

await main()
