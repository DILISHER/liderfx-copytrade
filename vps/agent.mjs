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
import crypto from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { commandTargets, planFollower, COPY_MAGIC, traderTicketFromComment, normalizeBalance, followsTrader, ENTRY_WAIT_MS, STOP_SETTLE_MS, entryLimit, newStopState } from './copy.mjs'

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
const COPY_ENABLED = process.env.MT5_COPY_ENABLED !== '0'
const COPY_DRY = process.env.MT5_COPY_DRYRUN === '1'
const PAUSE_FILE = path.join(path.dirname(envFile), 'PAUSE')
const BLOCKED_FILE = path.join(path.dirname(envFile), 'blocked-copies.json')
const blockedCopies = new Map() // "copierAccountId:traderTicket" -> ts (follower o'zi yopgan nusxalar qayta ochilmasin)
try {
  const rawBlocked = JSON.parse(fs.readFileSync(BLOCKED_FILE, 'utf8'))
  if (rawBlocked && typeof rawBlocked === 'object') {
    for (const [k, v] of Object.entries(rawBlocked)) if (Number.isFinite(Number(v))) blockedCopies.set(k, Number(v))
  }
} catch {}
function saveBlockedCopies() {
  try { fs.writeFileSync(BLOCKED_FILE, JSON.stringify(Object.fromEntries(blockedCopies)), 'utf8') } catch {}
}
const ownerOf = new Map() // treyder ticket -> treyder hisob id
// Nusxalarning SL/TP holati (kim o'zgartirgani shundan bilinadi). Qayta ishga tushganda saqlanadi.
const STOPS_FILE = path.join(path.dirname(envFile), 'copy-stops.json')
const copyStops = new Map() // copierAccountId -> Map(treyder ticket -> holat)
let savedStops = '{}'
try {
  const rawStops = JSON.parse(fs.readFileSync(STOPS_FILE, 'utf8'))
  for (const [id, rows] of Object.entries(rawStops || {})) copyStops.set(id, new Map(Object.entries(rows).map(([tt, st]) => [Number(tt), st])))
} catch {}
function saveCopyStops() {
  const json = JSON.stringify(Object.fromEntries([...copyStops].map(([id, rows]) => [id, Object.fromEntries(rows)])))
  if (json === savedStops) return
  savedStops = json
  try { fs.writeFileSync(STOPS_FILE, json, 'utf8') } catch {}
}
function stopsOf(copierId) {
  if (!copyStops.has(copierId)) copyStops.set(copierId, new Map())
  return copyStops.get(copierId)
}
const waitingEntry = new Map() // "copierId:traderTicket" -> narx qaytishini kutayotgan nusxa
const commandMeta = new Map() // buyruq kaliti -> natija kelganda kerak bo'ladigan ma'lumot

// Ochilmay qolgan nusxa haqida foydalanuvchiga xabar (server botga yuboradi).
// Treyder yopdi, lekin nusxa foydalanuvchining o'z SL/TP si sabab ochiq qoldi.
function reportDetached(copierId, action, attempt = 1) {
  void api(`/api/agent/accounts/${encodeURIComponent(copierId)}/copy-events`, {
    method: 'POST',
    body: { kind: 'detached', symbol: action.symbol, side: action.side, ticket: action.followerTicket, sourceTicket: action.traderTicket },
  }).catch((error) => {
    if (attempt < 3) setTimeout(() => reportDetached(copierId, action, attempt + 1), 5000)
    else log('  ochiq qolgan nusxa haqida xabar yuborilmadi:', error.message)
  })
}

function reportSkipped(copierId, wait, reason, attempt = 1) {
  void api(`/api/agent/accounts/${encodeURIComponent(copierId)}/copy-events`, {
    method: 'POST',
    body: { kind: 'skipped', reason, symbol: wait.symbol, side: wait.side, traderPrice: wait.traderPrice, price: wait.price, sourceTicket: wait.ticket },
  }).catch((error) => {
    if (attempt < 3) setTimeout(() => reportSkipped(copierId, wait, reason, attempt + 1), 5000)
    else log('  ochilmagan nusxa haqida xabar yuborilmadi:', error.message)
  })
}

// Serverga ketadigan pozitsiyalar: nusxada qo'lda o'zgartirilgan SL/TP va kechikish belgisi qo'shiladi.
function reportedPositions(state) {
  const rows = state.account.role === 'copier' ? copyStops.get(state.account.id) : null
  if (!rows?.size) return state.positions
  return state.positions.map((p) => {
    const st = rows.get(traderTicketFromComment(p.comment))
    return st ? { ...p, manualSl: Boolean(st.manualSl), manualTp: Boolean(st.manualTp), late: st.late || 0, detached: Boolean(st.detached), traderClosed: Boolean(st.told) } : p
  })
}
const ourCloseSent = new Map() // "copierAccountId:traderTicket" -> ts (biz yopgan nusxalar, treyder yopganda)
const COPY_LOT = {
  step: Number(process.env.MT5_COPY_STEP || 0.01),
  min: Number(process.env.MT5_COPY_MIN || 0.01),
  max: Number(process.env.MT5_COPY_MAX || 5),
  fixedLot: Number(process.env.MT5_COPY_FIXED_LOT || 0),
  multiplier: Number(process.env.MT5_COPY_MULT || 0),
}
// D:\LiderFX\terminals mavjud bo'lsa (nusxalar D diskka ko'chirilgan), o'sha ishlatiladi.
const D_TERMINALS = 'D:\\LiderFX\\terminals'
const TERMINALS_DIR = process.env.MT5_TERMINALS_DIR ||
  (process.platform === 'win32' && fs.existsSync(D_TERMINALS) ? D_TERMINALS
    : path.join(process.env.LOCALAPPDATA || process.env.APPDATA || os.homedir(), 'LiderFX', 'terminals'))

const running = new Map() // accountId -> { child, login, startedAt }
const lastAttempt = new Map() // accountId -> timestamp (qayta urinish cooldown)
const launchFailures = new Map() // accountId -> tasdiqlanmasdan yopilgan ochishlar soni
const rejectedLogins = new Map() // accountId -> { key, at }: broker rad etgan kirish ma’lumoti
const REJECT_RETRY_MS = Number(process.env.MT5_REJECT_RETRY_MS) || 3600000
// Yangi nusxa birinchi marta sekin ochiladi (fayllarni yangilaydi) — uzoqroq kutamiz.
const FIRST_CHECK_SEC = Number(process.env.LIDERFX_FIRST_CHECK_SEC || 180)
// Terminal o'z parolini olib ulgurmasdan Python uni parolsiz qayta ochib yubormasin.
const SETTLE_SEC = Number(process.env.LIDERFX_SETTLE_SEC || 12)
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
    signal: options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${response.status}`)
  }
  return data
}

async function reportStatus(id, status, message, extra = {}) {
  try {
    await api(`/api/agent/accounts/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: { status, message, ...extra },
    })
  } catch (error) {
    log(`  status yuborilmadi (${status}):`, error.message)
  }
}

// Bitta hisobdan bir vaqtda bitta so‘rov: server sekin bo‘lsa eski holat yangisidan keyin yetib bormasin.
function sendPositions(id, state) {
  if (state.reporting) {
    state.reportAgain = true
    return
  }
  state.reporting = true
  const sentClosed = (state.pendingClosed || []).slice()
  void reportPositions(id, state).then((sentOk) => {
    if (sentOk && sentClosed.length) {
      state.pendingClosed = (state.pendingClosed || []).filter((item) => !sentClosed.includes(item))
    }
  }).finally(() => {
    state.reporting = false
    if (state.reportAgain) {
      state.reportAgain = false
      sendPositions(id, state)
    }
  })
}

async function reportPositions(id, state) {
  // Shamlar faqat o'zgarganda yuboriladi (server oldingisini saqlab turadi) - internet tejaladi.
  // Har 5 daqiqada hammasi qayta yuboriladi: server qayta yoqilsa M1/M15 xotirasi bo'sh qoladi.
  const resend = Date.now() - (state.candlesFullAt || 0) > 300000
  const sent = resend ? {} : state.sentCandles || {}
  const changed = Object.entries(state.candles || {})
    .map(([key, rows]) => [key, rows, JSON.stringify(rows)])
    .filter(([key, , sig]) => sent[key] !== sig)
  try {
    await api(`/api/agent/accounts/${encodeURIComponent(id)}/positions`, {
      method: 'POST',
      timeoutMs: 30000,
      body: {
        // Server kompyuter soati to'g'riligini shundan tekshiradi.
        sentAt: Date.now(),
        positions: reportedPositions(state),
        candles: Object.fromEntries(changed.map(([key, rows]) => [key, rows])),
        closed: state.pendingClosed || [],
        balance: Number.isFinite(state.balance) ? state.balance : null,
        equity: Number.isFinite(state.equity) ? state.equity : null,
        profit: Number.isFinite(state.profit) ? state.profit : null,
        margin: Number.isFinite(state.margin) ? state.margin : null,
        freeMargin: Number.isFinite(state.freeMargin) ? state.freeMargin : null,
        marginLevel: Number.isFinite(state.marginLevel) ? state.marginLevel : null,
        tradeMode: state.tradeMode ?? null,
      },
    })
    if (resend) state.candlesFullAt = Date.now()
    state.sentCandles = { ...sent, ...Object.fromEntries(changed.map(([key, , sig]) => [key, sig])) }
    return true
  } catch (error) {
    if (!state.positionsFailLogAt || Date.now() - state.positionsFailLogAt > 60000) {
      state.positionsFailLogAt = Date.now()
      log(`  ${state.account.login}: pozitsiya yuborilmadi:`, error.message)
    }
    return false
  }
}

function terminalExe(dir) {
  const name = process.platform === 'win32' ? 'terminal64.exe' : 'terminal64.exe'
  return path.join(dir, name)
}

function metaquotesBase() {
  return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'MetaQuotes', 'Terminal')
}

function readOrigin(dir) {
  try {
    const buf = fs.readFileSync(path.join(dir, 'origin.txt'))
    let text = (buf[0] === 0xff && buf[1] === 0xfe) ? buf.slice(2).toString('utf16le') : buf.toString('utf8')
    text = text.replace(/\u0000/g, '').trim().replace(/^</, '').replace(/>$/, '').trim()
    return text || null
  } catch { return null }
}

function normalizePath(value) {
  return String(value || '').replace(/[\\/]+$/, '').toLowerCase()
}

// O'rnatilgan MT5 ma'lumot papkasi (servers.dat, common.ini shu yerda).
function installedDataDir() {
  const base = metaquotesBase()
  let match = null
  let newest = null
  try {
    for (const name of fs.readdirSync(base)) {
      const dir = path.join(base, name)
      const ini = path.join(dir, 'config', 'common.ini')
      const origin = readOrigin(dir)
      if (TERMINAL && origin && normalizePath(origin) === normalizePath(path.dirname(TERMINAL))) match = dir
      if (fs.existsSync(ini)) {
        const modified = fs.statSync(ini).mtimeMs
        if (!newest || modified > newest.modified) newest = { dir, modified }
      }
    }
  } catch {}
  return match || (newest ? newest.dir : null)
}

// common.ini: MCP serverini o'chiramiz (127.0.0.1:22346 band bo'lmasin) va
// Algo Trading ni yoqamiz. MT5 bu faylni har chiqishda qayta yozadi, shuning
// uchun har ishga tushirishdan oldin qo'llanadi.
function patchCommonIni(file, extra = []) {
  try {
    let text = ''
    try {
      const buf = fs.readFileSync(file)
      if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.slice(2).toString('utf16le')
      else if (buf.includes(0)) text = buf.toString('utf16le').replace(/^\uFEFF/, '')
      else text = buf.toString('utf8')
    } catch {}
    const lines = text.split(/\r?\n/)
    const targets = [
      ['mcp.metatrader', 'Enable', '0'],
      ['mcp.metaeditor', 'Enable', '0'],
      ['experts', 'Enabled', '1'],
      ...extra,
    ]
    for (const [section, key, value] of targets) {
      let start = -1
      let end = lines.length
      for (let i = 0; i < lines.length; i++) {
        const match = lines[i].trim().match(/^\[(.+)\]$/)
        if (!match) continue
        if (match[1].toLowerCase() === section) start = i
        else if (start >= 0) { end = i; break }
      }
      if (start < 0) {
        lines.push('', `[${section}]`, `${key}=${value}`)
        continue
      }
      let found = false
      for (let i = start + 1; i < end; i++) {
        const match = lines[i].match(/^(\s*)([^=;#]+?)\s*=\s*(.*)$/)
        if (match && match[2].trim().toLowerCase() === key.toLowerCase()) {
          lines[i] = `${match[1]}${key}=${value}`
          found = true
          break
        }
      }
      if (!found) lines.splice(start + 1, 0, `${key}=${value}`)
    }
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
    lines.push('')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const body = Buffer.from(lines.join('\r\n'), 'utf16le')
    fs.writeFileSync(file, Buffer.concat([Buffer.from([0xff, 0xfe]), body]))
  } catch (error) {
    log(`  common.ini yozilmadi (${file}):`, error.message)
  }
}

// Faqat nusxalarga: grafik tarixi va yangiliklar diskni to'ldirmasin (egasining o'z MT5 iga tegmaymiz).
const SMALL_COPY_SETTINGS = [
  ['charts', 'MaxBars', '5000'],
  ['common', 'NewsEnable', '0'],
]

// Nusxada kerak bo'lmagan dasturlar. MetaEditor va Tester o'chirilmaydi: ular yo'q bo'lsa MT5
// ularni yuklab olib, yangilanish uchun ruxsat so'raydi va hisob to'xtab qoladi.
const UNUSED_BINARIES = new Set(['uninstall.exe'])
const SYNC_BINARIES = ['terminal64.exe', 'metaeditor64.exe', 'metatester64.exe']

// Dastur fayllari (≈200 MB) har hisobga ko'chirilmaydi: D diskda bitta nusxa turadi,
// hisob papkalari unga hardlink bo'ladi. Asosiy MT5 yangilansa, yangi nusxa olinadi.
const BASE_DIR = path.join(path.dirname(TERMINALS_DIR), 'mt5-base')

function sharedBinary(source) {
  const info = fs.statSync(source)
  const cached = path.join(BASE_DIR, `${path.basename(source).toLowerCase()}.${Math.round(info.mtimeMs / 1000)}.${info.size}`)
  if (!fs.existsSync(cached)) {
    fs.mkdirSync(BASE_DIR, { recursive: true })
    fs.copyFileSync(source, `${cached}.tmp`)
    fs.utimesSync(`${cached}.tmp`, info.atime, info.mtime)
    fs.renameSync(`${cached}.tmp`, cached)
    // Hech bir hisob ishlatmayotgan eski versiyalar diskda qolmasin.
    const prefix = `${path.basename(source).toLowerCase()}.`
    for (const name of fs.readdirSync(BASE_DIR)) {
      const old = path.join(BASE_DIR, name)
      if (old === cached || !name.startsWith(prefix)) continue
      try { if (fs.statSync(old).nlink < 2) fs.rmSync(old, { force: true }) } catch {}
    }
  }
  return cached
}

function linkBinaries(target) {
  if (!TERMINAL) return
  for (const name of SYNC_BINARIES) {
    const source = path.join(path.dirname(TERMINAL), name)
    const copy = path.join(target, name)
    try {
      if (!fs.existsSync(source)) continue
      const shared = sharedBinary(source)
      if (fs.existsSync(copy)) {
        const have = fs.statSync(copy, { bigint: true })
        const want = fs.statSync(shared, { bigint: true })
        // Allaqachon umumiy fayl yoki nusxadagisi yangiroq — tegilmaydi.
        if (have.ino === want.ino || have.mtimeMs > want.mtimeMs + 2000n) continue
      }
      try {
        fs.rmSync(`${copy}.lfx`, { force: true })
        fs.linkSync(shared, `${copy}.lfx`)
        fs.rmSync(copy, { force: true })
        fs.renameSync(`${copy}.lfx`, copy)
      } catch {
        fs.rmSync(`${copy}.lfx`, { force: true })
        if (!fs.existsSync(copy)) fs.copyFileSync(shared, copy)
      }
    } catch (error) {
      log(`  ${name} tayyorlanmadi (${target}):`, error.message)
    }
  }
}

// Nusxa grafiksiz ochiladi: ochiq grafiklar har hisobga ≈100 MB narx tarixi yuklatardi.
function emptyProfiles(target) {
  const profiles = path.join(target, 'Profiles')
  try {
    if (fs.existsSync(profiles) && fs.lstatSync(profiles).isSymbolicLink()) fs.unlinkSync(profiles)
    const root = fs.realpathSync(target)
    // MT5 grafiklarni MQL5/Profiles ichida saqlaydi; ildizdagi Profiles — eski joylashuv.
    for (const charts of [path.join(profiles, 'Charts'), path.join(target, 'MQL5', 'Profiles', 'Charts')]) {
      fs.mkdirSync(path.join(charts, 'Default'), { recursive: true })
      // Boshqa papkaga (masalan asosiy MT5 ga) bog'langan bo'lsa tegilmaydi.
      if (!fs.realpathSync(charts).startsWith(root + path.sep)) continue
      for (const profile of fs.readdirSync(charts)) {
        const dir = path.join(charts, profile)
        for (const file of fs.readdirSync(dir)) {
          if (file.toLowerCase().endsWith('.chr')) fs.rmSync(path.join(dir, file), { force: true })
        }
      }
    }
  } catch (error) {
    log(`  grafik profili tozalanmadi (${target}):`, error.message)
  }
}

// MQL5 kutubxonasi (≈25 MB) ham har hisobda takrorlanmaydi: qidiruv terminalidagiga hardlink.
// Faqat o'zgarmaydigan kod fayllari umumiy. Sozlama, grafik, shablon, log va ma'lumot
// fayllari har hisobda o'ziniki — hisoblar bir-biriga aralashmaydi.
const SHARED_MQL5_DIRS = ['include', 'experts', 'indicators', 'scripts', 'libraries', 'services']
const SHARED_MQL5_FILES = /\.(mqh|mq5|ex5)$/i

function linkMql5(target) {
  const walk = (from, to) => {
    fs.mkdirSync(to, { recursive: true })
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const source = path.join(from, entry.name)
      const copy = path.join(to, entry.name)
      if (entry.isDirectory()) {
        if (fs.existsSync(copy) && fs.lstatSync(copy).isSymbolicLink()) continue
        walk(source, copy)
      } else if (entry.isFile() && SHARED_MQL5_FILES.test(entry.name) && !fs.existsSync(copy)) {
        try { fs.linkSync(source, copy) } catch {}
      }
    }
  }
  try {
    const source = path.join(FINDER_DIR, 'MQL5')
    if (!fs.existsSync(source)) return
    for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
      if (!entry.isDirectory() || !SHARED_MQL5_DIRS.includes(entry.name.toLowerCase())) continue
      const copy = path.join(target, 'MQL5', entry.name)
      if (fs.existsSync(copy) && fs.lstatSync(copy).isSymbolicLink()) continue
      walk(path.join(source, entry.name), copy)
    }
  } catch (error) {
    log(`  MQL5 bog‘lanmadi (${target}):`, error.message)
  }
}

// O'chirilgan hisobning papkasi butunlay olib tashlanadi (hammasi qayta yaratiladigan fayllar).
function removeTerminalCopy(id) {
  if (DRY || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return
  const dir = path.join(TERMINALS_DIR, id)
  if (!fs.existsSync(dir)) return
  try {
    killTerminalAt(terminalExe(dir))
    // Junction'lar avval uziladi, asosiy MT5 papkasiga tegilmasin.
    for (const parent of [dir, path.join(dir, 'MQL5')]) {
      if (!fs.existsSync(parent)) continue
      for (const name of fs.readdirSync(parent)) {
        const entry = path.join(parent, name)
        if (fs.lstatSync(entry).isSymbolicLink()) fs.unlinkSync(entry)
      }
    }
    fs.rmSync(dir, { recursive: true, force: true })
    log(`  o‘chirilgan hisob papkasi tozalandi: ${id}`)
  } catch (error) {
    log(`  papka o‘chirilmadi (${id}):`, error.message)
  }
}
let orphansRemoved = false

// Nusxalar o'zi yangilanmaydi: MT5 yangilanish papkasi o'rniga bo'sh fayl qo'yiladi.
// Papka nomi — o'rnatilgan yo'lning (katta harflarda, UTF-16) MD5 i.
function blockLiveUpdate(target) {
  if (process.platform !== 'win32') return
  try {
    const hash = crypto.createHash('md5').update(Buffer.from(target.toUpperCase(), 'utf16le')).digest('hex').toUpperCase()
    const dir = path.join(metaquotesBase(), hash)
    const block = path.join(dir, 'liveupdate')
    fs.mkdirSync(dir, { recursive: true })
    if (fs.existsSync(block)) {
      if (!fs.statSync(block).isDirectory()) return
      fs.rmSync(block, { recursive: true, force: true })
    }
    fs.writeFileSync(block, '')
  } catch (error) {
    log(`  yangilanish o‘chirilmadi (${target}):`, error.message)
  }
}

function prepareCommonIni(dataDir) {
  if (!dataDir) return
  const isCopy = normalizePath(path.dirname(dataDir)) === normalizePath(TERMINALS_DIR)
  patchCommonIni(path.join(dataDir, 'config', 'common.ini'), isCopy ? SMALL_COPY_SETTINGS : [])
}

// Barcha MT5 oynalarini yopamiz: keyingi ishga tushirishda yangi common.ini
// (Algo Trading yoniq) qo'llanadi. Pozitsiyalar serverda qoladi, yo'qolmaydi.
function killAllTerminals() {
  if (process.platform !== 'win32') return
  try {
    spawnSync('taskkill', ['/F', '/IM', 'terminal64.exe'], { stdio: 'ignore', windowsHide: true })
  } catch {}
}

// Faqat shu nusxa papkasidan ochilgan MT5 ni yopamiz. Parolsiz qolgan eski oyna
// papkani band qilsa, yangi (parolli) ochilish 1 soniyada o'zi yopilib ketadi.
function killTerminalAt(exe) {
  if (process.platform !== 'win32') return
  const script = 'Get-CimInstance Win32_Process -Filter "Name=\'terminal64.exe\'" | ' +
    'Where-Object { $_.ExecutablePath -eq $env:LFX_EXE } | ' +
    'ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Wait-Process -Id $_.ProcessId -Timeout 10 -ErrorAction SilentlyContinue }'
  try {
    spawnSync('powershell', ['-NoProfile', '-Command', script], {
      env: { ...process.env, LFX_EXE: exe }, stdio: 'ignore', windowsHide: true, timeout: 30000,
    })
  } catch {}
}

function prepareAllTerminals() {
  prepareCommonIni(installedDataDir())
  try {
    for (const name of fs.readdirSync(TERMINALS_DIR)) {
      prepareCommonIni(path.join(TERMINALS_DIR, name))
    }
  } catch {}
}

// Eng yangi servers.dat ni qo'llaymiz: o'rnatilgan terminal yangi demo server
// (Exness-MT5TrialN) ro'yxatini olgan bo'lsa, nusxa ham ko'rsin.
function seedServers(target) {
  const configDir = path.join(target, 'config')
  const destination = path.join(configDir, 'servers.dat')
  // Broker qidiruvi bilan olingan ro'yxat boshqa terminalnikiga almashtirilmaydi.
  if (fs.existsSync(path.join(configDir, 'lfx-servers.keep'))) return true
  let best = null
  try {
    const candidates = []
    const base = metaquotesBase()
    for (const name of fs.readdirSync(base)) {
      candidates.push(path.join(base, name, 'config', 'servers.dat'))
    }
    const local = path.join(TERMINALS_DIR)
    if (fs.existsSync(local)) {
      for (const name of fs.readdirSync(local)) candidates.push(path.join(local, name, 'config', 'servers.dat'))
    }
    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue
      const modified = fs.statSync(candidate).mtimeMs
      if (!best || modified > best.modified) best = { file: candidate, modified }
    }
  } catch {}
  if (!best) return false
  try {
    const current = fs.existsSync(destination) ? fs.statSync(destination).mtimeMs : 0
    if (best.modified > current) {
      fs.mkdirSync(configDir, { recursive: true })
      fs.copyFileSync(best.file, destination)
    }
  } catch (error) {
    log(`  servers.dat ko‘chirilmadi:`, error.message)
    return false
  }
  return true
}

function latestLogFile(dataDir) {
  try {
    const dir = path.join(dataDir, 'logs')
    const files = fs.readdirSync(dir)
      .filter((name) => name.endsWith('.log'))
      .map((name) => ({ name, modified: fs.statSync(path.join(dir, name)).mtimeMs }))
      .sort((a, b) => b.modified - a.modified)
    return files.length ? path.join(dir, files[0].name) : null
  } catch { return null }
}

// Terminal jurnalining oxirgi qatorlaridan aniq sababni ajratib olamiz.
function explainTerminal(dataDir) {
  if (!dataDir) return ''
  const file = latestLogFile(dataDir)
  if (!file) return ''
  try {
    const buf = fs.readFileSync(file)
    let text
    if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.slice(2).toString('utf16le')
    else if (buf.includes(0)) text = buf.toString('utf16le')
    else text = buf.toString('utf8')
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(-400)
    const joined = lines.join('\n').toLowerCase()
    if (joined.includes('authorization failed') || joined.includes('invalid account') || joined.includes('account disabled')) {
      return 'login/parol broker tomonidan rad etildi'
    }
    if (joined.includes('unknown server') || joined.includes('server not found')) {
      return 'server nomi topilmadi (demo server nomini aynan ko‘chiring)'
    }
    if (joined.includes('mcp bind error')) return 'MT5 ichki MCP porti band'
    if (joined.includes('no connection') || joined.includes('connection failed') || joined.includes('network')) {
      return 'serverga ulanmadi (internet yoki server nomi)'
    }
    const errorLine = lines.filter((line) => /error|failed|denied|invalid/i.test(line)).slice(-1)[0]
    return errorLine ? errorLine.replace(/^\S+\s+\S+\s+/, '').slice(0, 160) : ''
  } catch { return '' }
}

// MT5 ni /config bilan ishga tushiramiz: Login/Password/Server configdan olinadi,
// terminal oynasida login dialogi chiqmaydi (kalitlar bilan ochishdagidan ishonchli).
function writeLoginConfig(dataDir, account) {
  const file = path.join(dataDir, 'config', 'lfx-login.ini')
  const lines = [
    '[Common]',
    `Login=${account.login}`,
    `Password=${account.password || ''}`,
    `Server=${account.server}`,
    '',
  ]
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const body = Buffer.from(lines.join('\r\n'), 'utf16le')
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0xff, 0xfe]), body]))
  return file
}

const COPY_SKIP_TOP = new Set(['bases', 'logs', 'temp', 'tester'])

function isSkippedEntry(segments, name) {
  const lower = name.toLowerCase()
  if (segments.length === 0 && COPY_SKIP_TOP.has(lower)) return true
  if (segments.length === 1 && segments[0].toLowerCase() === 'mql5' && (lower === 'logs' || lower === 'files')) return true
  if (segments.length === 1 && segments[0].toLowerCase() === 'config' && lower === 'accounts.dat') return true
  return false
}

function dirSizeSkipping(src, segments = []) {
  let total = 0
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (isSkippedEntry(segments, entry.name)) continue
    const full = path.join(src, entry.name)
    if (entry.isDirectory()) total += dirSizeSkipping(full, [...segments, entry.name])
    else { try { total += fs.statSync(full).size } catch {} }
  }
  return total
}

function freeBytes(dir) {
  try {
    const stat = fs.statfsSync(dir)
    return Number(stat.bavail) * Number(stat.bsize)
  } catch { return Infinity }
}

// Terminalni yengil nusxalaymiz: binar fayllar manbaga hardlink, katta papkalar junction.
// Har hisobga faqat o'z config/ va Bases/ (kesh) qoladi — ≈100-200 MB, 1.2 GB emas.
function linkOrCopy(srcPath, dstPath, isDir) {
  try {
    if (isDir) fs.symlinkSync(srcPath, dstPath, 'junction')
    else fs.linkSync(srcPath, dstPath)
  } catch {
    try { isDir ? fs.cpSync(srcPath, dstPath, { recursive: true }) : fs.copyFileSync(srcPath, dstPath) } catch {}
  }
}

function copyTerminalTree(sourceDir, target) {
  fs.mkdirSync(target, { recursive: true })
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const name = entry.name
    const lower = name.toLowerCase()
    const srcPath = path.join(sourceDir, name)
    const dstPath = path.join(target, name)
    if (UNUSED_BINARIES.has(lower) || SYNC_BINARIES.includes(lower) || lower === 'profiles') continue
    if (lower === 'bases' || lower === 'logs' || lower === 'temp' || lower === 'tester') {
      fs.mkdirSync(dstPath, { recursive: true })
      continue
    }
    if (lower === 'config' && entry.isDirectory()) {
      // Config har hisobda alohida (login/servers.dat shu yerda).
      const walk = (src, dst) => {
        fs.mkdirSync(dst, { recursive: true })
        for (const child of fs.readdirSync(src, { withFileTypes: true })) {
          if (child.name.toLowerCase() === 'accounts.dat') continue
          const childSrc = path.join(src, child.name)
          const childDst = path.join(dst, child.name)
          if (child.isDirectory()) walk(childSrc, childDst)
          else { try { fs.copyFileSync(childSrc, childDst) } catch {} }
        }
      }
      walk(srcPath, dstPath)
      continue
    }
    if (lower === 'mql5' && entry.isDirectory()) {
      // MQL5: kodlar junction, yoziladigan Logs/Files har hisobda alohida.
      fs.mkdirSync(dstPath, { recursive: true })
      for (const child of fs.readdirSync(srcPath, { withFileTypes: true })) {
        const childLower = child.name.toLowerCase()
        const childSrc = path.join(srcPath, child.name)
        const childDst = path.join(dstPath, child.name)
        if (childLower === 'logs' || childLower === 'files') { fs.mkdirSync(childDst, { recursive: true }); continue }
        linkOrCopy(childSrc, childDst, child.isDirectory())
      }
      continue
    }
    linkOrCopy(srcPath, dstPath, entry.isDirectory())
  }
  for (const extra of ['Bases/Default/History', 'Bases/Default/Alerts', 'MQL5/Logs', 'MQL5/Files']) {
    fs.mkdirSync(path.join(target, extra), { recursive: true })
  }
  linkBinaries(target)
}

// Har ishga tushishda nusxalarni kichraytiramiz: narx tarixi, tiklar, jurnallar va
// keraksiz dasturlar o'chiriladi (MT5 kerakligini o'zi qayta yuklaydi).
function pruneTerminalCopies() {
  const remove = (target) => { try { fs.rmSync(target, { recursive: true, force: true }) } catch {} }
  const list = (dir) => { try { return fs.readdirSync(dir) } catch { return [] } }
  for (const name of list(TERMINALS_DIR)) {
    const dir = path.join(TERMINALS_DIR, name)
    for (const file of list(dir)) if (UNUSED_BINARIES.has(file.toLowerCase())) remove(path.join(dir, file))
    remove(path.join(dir, 'Logs'))
    remove(path.join(dir, 'temp'))
    for (const server of list(path.join(dir, 'Bases'))) {
      for (const sub of ['history', 'ticks', 'news', 'mail']) remove(path.join(dir, 'Bases', server, sub))
    }
  }
}

function prepareTerminal(account) {
  // Har bir hisob uchun alohida nusxa: MT5 /portable rejimida ma'lumotni
  // terminal yonida saqlaydi, shuning uchun bitta papkani bo'lishib bo'lmaydi.
  const target = path.join(TERMINALS_DIR, account.id)
  const exe = terminalExe(target)
  if (fs.existsSync(exe)) {
    linkBinaries(target)
    emptyProfiles(target)
    blockLiveUpdate(target)
    seedServers(target)
    prepareCommonIni(target)
    return exe
  }

  if (!TERMINAL) {
    throw new Error('MT5_TERMINAL ko‘rsatilmagan (terminal64.exe yo‘li)')
  }
  if (!fs.existsSync(TERMINAL)) {
    throw new Error(`terminal64.exe topilmadi: ${TERMINAL}`)
  }
  const sourceDir = path.dirname(TERMINAL)
  log(`  terminal nusxasi yaratilmoqda: ${target}`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  // Yarim qolgan nusxa (exe yo'q) — tozalab, yangidan boshlaymiz.
  if (fs.existsSync(target)) fs.rmSync(target, { recursive: true, force: true })
  const needed = dirSizeSkipping(path.join(sourceDir, 'config')) + 50 * 1048576
  const free = freeBytes(path.dirname(target))
  if (free < needed) {
    throw new Error(`Kompyuter diskida joy yetmayapti: nusxa uchun +${Math.round(needed / 1048576)} MB kerak, bo'sh joy ${Math.round(free / 1048576)} MB. Keraksiz fayllarni tozalang.`)
  }
  try {
    copyTerminalTree(sourceDir, target)
  } catch (error) {
    try { fs.rmSync(target, { recursive: true, force: true }) } catch {}
    throw new Error(`Terminal nusxasi yaratilmadi (disk xatosi ${error.code || ''}): ${error.message}`)
  }
  if (!fs.existsSync(terminalExe(target))) {
    throw new Error(`nusxa ichida terminal64.exe yo‘q: ${target}`)
  }
  emptyProfiles(target)
  blockLiveUpdate(target)
  seedServers(target)
  prepareCommonIni(target)
  // Nusxaga manba terminalning hisoblar ro'yxati ko'chib o'tmasin:
  // bo'lmasa MT5 boshqa (egasi) hisob bilan ulanib, login dialogi ochishi mumkin.
  try { fs.rmSync(path.join(target, 'config', 'accounts.dat'), { force: true }) } catch {}
  return terminalExe(target)
}

// Yangi broker: MT5 server manzilini bilmasa, alohida terminalda broker nomi qidiriladi.
const FINDER_DIR = path.join(path.dirname(TERMINALS_DIR), 'broker-finder')
const brokerSearches = new Map() // "accountId:server" -> vaqt

function runFindBroker(python, exe, server) {
  return new Promise((resolve) => {
    const child = spawn(python, ['-u', path.join(process.cwd(), 'vps', 'find_broker.py'), exe, server], {
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    })
    let out = ''
    child.stdout.on('data', (chunk) => { out += chunk })
    const timer = setTimeout(() => { try { child.kill() } catch {} }, 180000)
    child.on('error', (error) => { clearTimeout(timer); resolve({ ok: false, error: error.message }) })
    child.on('exit', () => {
      clearTimeout(timer)
      const lines = out.trim().split(/\r?\n/).filter(Boolean)
      try { resolve(JSON.parse(lines[lines.length - 1])) } catch { resolve({ ok: false, error: 'javob o‘qilmadi' }) }
    })
  })
}

// Topilgan serverlar ro'yxati dataDir ga qo'yiladi. main — foydalanuvchining o'z MT5 i:
// qidiruv uning ro'yxati ustiga qo'shiladi, shunda oldingi brokerlari yo'qolmaydi.
async function findBroker(account, dataDir, main = false) {
  if (DRY || process.platform !== 'win32' || !TERMINAL || !dataDir) return false
  const python = findPython()
  if (!python) return false
  brokerSearches.set(`${account.id}:${account.server}`, Date.now())
  const exe = terminalExe(FINDER_DIR)
  try {
    if (!fs.existsSync(exe)) copyTerminalTree(path.dirname(TERMINAL), FINDER_DIR)
    killTerminalAt(exe)
    const config = path.join(FINDER_DIR, 'config')
    fs.mkdirSync(config, { recursive: true })
    for (const name of ['accounts.dat', 'lfx-login.ini']) fs.rmSync(path.join(config, name), { force: true })
    linkBinaries(FINDER_DIR)
    emptyProfiles(FINDER_DIR)
    blockLiveUpdate(FINDER_DIR)
    const list = path.join(config, 'servers.dat')
    const destination = path.join(dataDir, 'config', 'servers.dat')
    if (main && fs.existsSync(destination)) {
      fs.copyFileSync(destination, list)
      fs.copyFileSync(destination, `${destination}.lfx-bak`)
    } else {
      seedServers(FINDER_DIR)
    }
    prepareCommonIni(FINDER_DIR)
    log(`  ${account.login}: broker serveri qidirilmoqda (“${account.server}”)...`)
    const result = await runFindBroker(python, exe, account.server)
    killTerminalAt(exe)
    log(`  ${account.login}: qidiruv natijasi — ${result.ok ? 'topildi' : 'topilmadi'} ${result.error || JSON.stringify(result.rows || [])}`)
    if (!result.ok || !fs.existsSync(list)) return false
    fs.mkdirSync(path.dirname(destination), { recursive: true })
    fs.copyFileSync(list, destination)
    const now = new Date()
    fs.utimesSync(destination, now, now)
    if (!main) fs.writeFileSync(path.join(dataDir, 'config', 'lfx-servers.keep'), '')
    return true
  } catch (error) {
    log(`  ${account.login}: broker qidiruvida xato —`, error.message)
    return false
  }
}

const SELF_EXIT_WAIT_MS = 90000
// Hisoblar o'rnatilgan (foydalanuvchining o'z) MT5 ida ochilmaydi: u yangilanish so'rab to'xtab qolardi.
const USE_INSTALLED = process.env.MT5_USE_INSTALLED === '1'

function launch(account) {
  if (!DRY) {
    // Eski worker yoki egasiz oyna qolmasin.
    try { workers.get(account.id)?.child?.kill() } catch {}
    workers.delete(account.id)
    killTerminalAt(terminalExe(path.join(TERMINALS_DIR, account.id)))
  }
  const exe = DRY ? terminalExe(path.join(TERMINALS_DIR, account.id)) : prepareTerminal(account)
  const configFile = writeLoginConfig(path.dirname(exe), account)
  const argv = [
    '/portable',
    `/config:${configFile}`,
  ]

  if (DRY) {
    log(`  (dry-run) ishga tushirilardi: ${exe} /portable /config:lfx-login.ini login:${account.login} server:${account.server}`)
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
    if (running.get(account.id)?.child !== child) return
    running.delete(account.id)
    // Kod 0 — MT5 o'zi yopildi (odatda avtomatik yangilanish). Darhol qayta ochsak yangilanish
    // buziladi va terminal qayta-qayta uzilaveradi, shuning uchun 90 soniya kutamiz.
    if (code === 0) {
      try { workers.get(account.id)?.child?.kill() } catch {}
      workers.delete(account.id)
      lastAttempt.set(account.id, Date.now() + SELF_EXIT_WAIT_MS - 60000)
    }
  })
  child.on('error', (error) => {
    log(`  terminal ishga tushmadi (account ${account.login}):`, error.message)
    running.delete(account.id)
  })
  return { child, login: account.login, startedAt: Date.now() }
}

// Masofaviy treyderlar: terminal bu PCda emas — pozitsiyalar serverdan olinadi.
const remoteTraders = new Map() // id -> { account, positions, balance, currency, ready }
let pollingRemote = false
let lastRemoteLogAt = 0

async function pollRemoteTraders() {
  if (pollingRemote || !remoteTraders.size) return
  pollingRemote = true
  try {
    const ids = [...remoteTraders.keys()].join(',')
    const data = await api(`/api/agent/trader-positions?ids=${encodeURIComponent(ids)}`)
    const traders = Array.isArray(data.traders) ? data.traders : []
    const seen = new Set()
    for (const t of traders) {
      seen.add(t.id)
      const entry = remoteTraders.get(t.id)
      if (!entry) continue
      entry.positions = Array.isArray(t.positions) ? t.positions : []
      if (t.balance != null) entry.balance = Number(t.balance)
      if (t.currency) entry.currency = t.currency
      // Stale treyder: eski/bo'sh ma'lumot bilan nusxani buzmaymiz — shu siklda o'tkazamiz.
      entry.ready = !t.stale
      entry.stale = Boolean(t.stale)
    }
    for (const [id, entry] of remoteTraders) {
      if (!seen.has(id)) entry.ready = false
    }
    if (Date.now() - lastRemoteLogAt > 60000) {
      lastRemoteLogAt = Date.now()
      const ready = [...remoteTraders.values()].filter((e) => e.ready).length
      log(`  masofaviy treyderlar: ${remoteTraders.size} ta, tayyor ${ready} ta`)
    }
  } catch (error) {
    if (Date.now() - lastRemoteLogAt > 60000) {
      lastRemoteLogAt = Date.now()
      log('  treyder pozitsiyalari olinmadi:', error.message)
    }
  } finally {
    pollingRemote = false
  }
}

async function sync() {
  const data = await api('/api/agent/accounts')
  const accounts = Array.isArray(data.accounts) ? data.accounts : []
  log(`backend: ${accounts.length} ta hisob`)
  const liveCount = accounts.filter((a) => a.accountType !== 'demo').length
  if (liveCount) log(`  ⚠️ ${liveCount} ta live/prop hisob bor — ular ham nusxalanadi (demo sinov rejimi)`)

  // Rol yoki hisob turi telefonda o'zgargan bo'lsa, copy engine darhol ko'rsin.
  for (const account of accounts) {
    const state = workers.get(account.id)
    if (state) state.account = account
  }
  // Worker javob bermayapti (masalan history tekshiruvida tiqilib qolgan) — qayta ishga tushiramiz.
  for (const [workerId, state] of workers) {
    if (state.lastStreamAt && Date.now() - state.lastStreamAt > 90000) {
      log(`  ${state.account.login}: worker 90 soniyadan beri javob bermayapti — qayta ishga tushiriladi`)
      workers.delete(workerId)
      try { state.child?.kill() } catch {}
    }
  }

  // Parolsiz (masofaviy treyder) hisoblar: terminal ochilmaydi, serverdan pozitsiya olinadi.
  const localAccounts = []
  const seenRemote = new Set()
  for (const account of accounts) {
    if (account.positionsOnly) {
      seenRemote.add(account.id)
      const prev = remoteTraders.get(account.id)
      remoteTraders.set(account.id, {
        account,
        positions: prev?.positions || [],
        balance: prev?.balance ?? (account.balance != null ? Number(account.balance) : 0),
        currency: account.currency || prev?.currency || '',
        ready: prev?.ready || false,
      })
    } else {
      localAccounts.push(account)
    }
  }
  for (const id of [...remoteTraders.keys()]) {
    if (!seenRemote.has(id)) remoteTraders.delete(id)
  }

  const seen = new Set()
  for (const [index, account] of localAccounts.entries()) {
    seen.add(account.id)
    if (!account.password) {
      log(`  ${account.login}: parol ochilmadi, o‘tkazib yuborildi`)
      await reportStatus(account.id, 'error', 'Parolni ochib bo‘lmadi (kalit o‘zgargan?)')
      continue
    }
    const current = running.get(account.id)
    if (current?.key && current.key !== credentialsKey(account)) {
      log(`  ${account.login}: kirish ma’lumoti o‘zgargan, terminal qayta ochiladi`)
      running.delete(account.id)
      launchFailures.delete(account.id)
      lastAttempt.delete(account.id)
      try { workers.get(account.id)?.child?.kill() } catch {}
      workers.delete(account.id)
      try { current.child?.kill() } catch {}
    }
    if (running.has(account.id)) {
      const handle = running.get(account.id)
      if (handle.verified === false) {
        if (Date.now() >= (handle.nextCheckAt || 0)) await checkTerminal(account, handle)
        continue
      }
      if (!workers.has(account.id) && account.status === 'deployed') {
        const installed = USE_INSTALLED && index === 0
        const workerTerminal = installed ? TERMINAL : terminalExe(path.join(TERMINALS_DIR, account.id))
        startWorker(account, workerTerminal, installed ? '0' : '1')
      }
      const state = workers.get(account.id)
      // Telefonda qayta ulangan (rol o'zgargan) bo'lsa, holatni tiklaymiz.
      if (state?.ready && account.status !== 'deployed') {
        await reportStatus(account.id, 'deployed', `MT5 ulandi · ${account.login} · balans ${Math.round(state.balance)}`)
      }
      log(`  ${account.login}: allaqachon ishlayapti`)
      continue
    }
    // Broker rad etgan bo'lsa, parol oynasini qayta-qayta ochmaymiz. Ilovada qayta ulansa
    // (status 'pending' yoki yangi ma'lumot) darhol, aks holda bir soatdan keyin urinamiz.
    const rejection = rejectedLogins.get(account.id)
    if (rejection) {
      if (account.status !== 'pending' && rejection.key === credentialsKey(account) && Date.now() - rejection.at < REJECT_RETRY_MS) continue
      rejectedLogins.delete(account.id)
      launchFailures.delete(account.id)
      lastAttempt.delete(account.id)
    }
    // Terminal yopilib qolgan bo'lsa, qayta ochamiz (lekin tez-tez emas).
    const last = lastAttempt.get(account.id) || 0
    const wait = Math.min(600000, 60000 * 2 ** Math.max(0, (launchFailures.get(account.id) || 0) - 1))
    if (Date.now() - last < wait) continue
    lastAttempt.set(account.id, Date.now())
    log(`  ${account.login} (${account.role}, ${account.accountType}): ishga tushirilmoqda`)
    try {
      const useSingle = USE_INSTALLED && index === 0 && Boolean(TERMINAL)
      let terminalPath = ''
      let handle = null

      if (useSingle) {
        log(`  ${account.login}: mavjud MT5 bilan ishlaymiz (nusxa ochilmaydi)`)
        handle = launchDirect(account)
        terminalPath = TERMINAL
      } else {
        // Yangi nusxa: broker ro'yxatda bo'lmasligi mumkin, avval qidirib olamiz.
        const target = path.join(TERMINALS_DIR, account.id)
        if (!DRY && !fs.existsSync(terminalExe(target))) {
          prepareTerminal(account)
          await findBroker(account, target)
          linkMql5(target)
        }
        handle = launch(account)
        terminalPath = handle.child ? terminalExe(path.join(TERMINALS_DIR, account.id)) : ''
      }
      Object.assign(handle, {
        key: credentialsKey(account),
        verified: DRY,
        terminalPath,
        portable: useSingle ? '0' : '1',
        dataDir: useSingle ? installedDataDir() : path.join(TERMINALS_DIR, account.id),
      })
      running.set(account.id, handle)
      if (DRY) {
        await reportStatus(account.id, 'deployed', 'Sinov rejimi: terminal ochilmadi')
        continue
      }
      // Tasdiqlanmasdan yopilsa, keyingi ochilish sekinlashib boradi (ketma-ket miltillamasin).
      handle.child?.on('exit', () => {
        if (!handle.verified) launchFailures.set(account.id, (launchFailures.get(account.id) || 0) + 1)
      })
      log(`  ${account.login}: terminal tekshirilmoqda...`)
      await checkTerminal(account, handle)
    } catch (error) {
      log(`  ${account.login}: xato —`, error.message)
      await reportStatus(account.id, 'error', error.message.slice(0, 300))
    }
  }

  for (const [id, state] of workers) {
    if (seen.has(id)) continue
    log(`  hisob o‘chirilgan, copy engine yopilmoqda: ${state.account.login}`)
    try { state.child?.kill() } catch {}
    workers.delete(id)
  }

  // Telefonda o'chirilgan hisoblarning terminalini yopamiz.
  for (const [id, handle] of running) {
    if (seen.has(id)) continue
    log(`  hisob o‘chirilgan, terminal yopilmoqda: ${handle.login}`)
    try { handle.child?.kill() } catch {}
    running.delete(id)
    removeTerminalCopy(id)
  }

  // Agent o'chiq paytida o'chirilgan hisoblar papkalari (ro'yxat bo'sh kelsa tegilmaydi).
  if (!orphansRemoved && accounts.length) {
    orphansRemoved = true
    let names = []
    try { names = fs.readdirSync(TERMINALS_DIR) } catch {}
    for (const name of names) if (!accounts.some((account) => account.id === name)) removeTerminalCopy(name)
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


function runPythonAccountCheck(account, terminalPath, portable = '1', deadlineSec = 45) {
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
        MT5_INIT_DEADLINE: String(deadlineSec),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    child.stdout.on('data', (chunk) => { out += chunk })
    const timer = setTimeout(() => {
      try { child.kill() } catch {}
      resolve({ ok: false, error: `terminal ${deadlineSec + 10} soniyada javob bermadi` })
    }, (deadlineSec + 10) * 1000)
    child.on('exit', () => {
      clearTimeout(timer)
      const lines = out.trim().split(/\r?\n/).filter(Boolean)
      try { resolve(JSON.parse(lines[lines.length - 1])) } catch { resolve({ ok: false, error: 'javob o‘qilmadi' }) }
    })
  })
}

function launchDirect(account) {
  if (!TERMINAL) throw new Error('MT5_TERMINAL ko‘rsatilmagan')
  prepareCommonIni(installedDataDir())
  const configFile = writeLoginConfig(installedDataDir(), account)
  const child = spawn(TERMINAL, [
    `/config:${configFile}`,
  ], {
    cwd: path.dirname(TERMINAL),
    detached: false,
    stdio: 'ignore',
    windowsHide: false,
  })
  child.on('exit', (code) => {
    log(`  terminal yopildi (account ${account.login}), kod ${code}`)
    if (running.get(account.id)?.child === child) running.delete(account.id)
  })
  child.on('error', (error) => {
    log(`  terminal ishga tushmadi (account ${account.login}):`, error.message)
    running.delete(account.id)
  })
  return { child, login: account.login, startedAt: Date.now() }
}

// Bugungi jurnalda shu login bo'yicha tarmoq yozuvi yo'qligini tekshiradi.
function neverConnected(dataDir, login) {
  const file = dataDir ? latestLogFile(dataDir) : null
  if (!file) return false
  try {
    const buf = fs.readFileSync(file)
    const text = buf.includes(0) ? buf.toString('utf16le') : buf.toString('utf8')
    // Faqat oxirgi ishga tushishdan keyingi qatorlar hisobga olinadi.
    const start = text.lastIndexOf('MetaTrader 5 x64 build')
    return !text.slice(Math.max(0, start)).includes(`Network\t'${login}'`)
  } catch {
    return false
  }
}

// Tekshiruv natijasini backendga yozadi. Xato bo'lsa oyna YOPILMAYDI va nusxa
// O'CHIRILMAYDI: MT5 yuklanib ulguradi, keyingi siklda shu oynaning o'zi qayta tekshiriladi.
async function checkTerminal(account, handle) {
  const isCopy = handle.portable === '1'
  if (!handle.checks) await new Promise((resolve) => setTimeout(resolve, SETTLE_SEC * 1000))
  // Biz ochgan nusxa yopilib qolgan bo'lsa, tekshirmaymiz: Python uni parolsiz ochib qo'yadi.
  if (isCopy && handle.child && (handle.child.exitCode !== null || handle.child.signalCode !== null)) {
    reopenCopy(account, handle)
    await reportStatus(account.id, 'error', 'MT5 oynasi yopildi, parol bilan qayta ochiladi')
    return
  }
  const check = await runPythonAccountCheck(account, handle.terminalPath, handle.portable, handle.checks ? 45 : FIRST_CHECK_SEC)
  handle.checks = (handle.checks || 0) + 1
  if (!check) {
    handle.verified = true
    await reportStatus(account.id, 'deployed', 'MT5: Python yo‘q, tasdiqlash o‘tkazib yuborildi')
    return
  }
  if (check.ok) {
    handle.verified = true
    launchFailures.delete(account.id)
    const info = check.account || {}
    await reportStatus(account.id, 'deployed',
      `MT5 ulandi · ${info.login} · ${info.currency} ${Math.round(Number(info.balance) || 0)}${info.trade_allowed ? '' : ' · savdo yopiq'}`,
      { balance: Number(info.balance) || null, currency: info.currency || null })
    log(`  ${account.login}: tasdiqlandi (${info.currency} ${info.balance}, trade_allowed=${info.trade_allowed})`)
    startWorker(account, handle.terminalPath, handle.portable)
    return
  }
  const base = check.error || 'terminal tasdiqlanmadi'
  // Broker rad etdi: nusxa oynasini yopamiz, aks holda u parol so'rab turaveradi.
  if (isCopy && /\(-6,|authorization failed/i.test(base)) {
    rejectedLogins.set(account.id, { key: credentialsKey(account), at: Date.now() })
    reopenCopy(account, handle)
    await reportStatus(account.id, 'error',
      `Broker rad etdi: login, parol yoki server (Demo/Real) noto‘g‘ri. Server: ${account.server}. Ilovada hisobni qayta ulang.`.slice(0, 300))
    log(`  ${account.login}: broker rad etdi, oyna yopildi (${base})`)
    return
  }
  let detail = explainTerminal(handle.dataDir)
  // Jurnalda tarmoqqa urinish umuman yo'q: MT5 bu broker serverining manzilini bilmaydi.
  if (/IPC|-10005|javob bermadi/i.test(base) && neverConnected(handle.dataDir, account.login)) {
    const searched = brokerSearches.get(`${account.id}:${account.server}`) || 0
    if (Date.now() - searched > 3600000) {
      reopenCopy(account, handle)
      await reportStatus(account.id, 'pending', `Broker serveri qidirilmoqda: ${account.server}`.slice(0, 300))
      if (await findBroker(account, handle.dataDir, !isCopy)) {
        lastAttempt.delete(account.id)
        launchFailures.delete(account.id)
        await reportStatus(account.id, 'pending', 'Broker serveri topildi, qayta ulanmoqda')
        return
      }
    }
    detail = `“${account.server}” serveri topilmadi. Server nomini broker xatidagidek aniq yozib, hisobni qayta ulang`
  }
  const message = detail ? `${base} · ${detail}` : base
  await reportStatus(account.id, 'error', `MT5: ${message}`.slice(0, 300))
  log(`  ${account.login}: ${message}`)
  // Nusxa javob bermayapti (parol oynasida qotgan): yopib, keyingi safar parol bilan qayta ochamiz.
  if (isCopy && /IPC|-10005|javob bermadi/i.test(base)) {
    reopenCopy(account, handle)
    return
  }
  // Noto'g'ri parolni brokerga tez-tez yubormaymiz.
  const rejected = /rad etildi|authorization/i.test(message)
  handle.nextCheckAt = Date.now() + (rejected || handle.checks >= 5 ? 300000 : 30000)
}

// Nusxani to'liq yopadi; keyingi sikl uni /config (parol) bilan qayta ochadi.
function reopenCopy(account, handle) {
  try { handle.child?.kill() } catch {}
  killTerminalAt(handle.terminalPath)
  running.delete(account.id)
}

// Telefonda login/parol/server o'zgarsa, terminal qaytadan ochiladi.
function credentialsKey(account) {
  return crypto.createHash('sha256').update(JSON.stringify([account.login, account.password, account.server])).digest('hex')
}

// ---- Copy engine: har bir hisob uchun doimiy Python worker ----
const workers = new Map() // accountId -> { child, account, positions, balance, ready }
const pending = new Map() // "accountId:key" -> timestamp
const failures = new Map() // key -> ketma-ket xatolar soni
const failureAt = new Map() // key -> oxirgi xato vaqti
const sent = new Map() // command id -> key
const inflight = new Map() // buyruq kaliti -> yuborilgan vaqt (javob kelguncha)
let lastCopyWarn = 0
let lastTerminalRestart = 0
let tradeFlagRestarts = 0

function restartAllTerminals(reason) {
  if (Date.now() - lastTerminalRestart < 60000) return
  lastTerminalRestart = Date.now()
  log(`  barcha terminal qayta ishga tushiriladi: ${reason}`)
  killAllTerminals()
  for (const [, handle] of running) { try { handle.child?.kill() } catch {} }
  for (const [, state] of workers) { try { state.child?.kill() } catch {} }
  running.clear()
  workers.clear()
  lastAttempt.clear()
  pending.clear()
  inflight.clear()
}

function startWorker(account, terminalPath, portable) {
  if (workers.has(account.id)) return workers.get(account.id)
  const python = findPython()
  if (!python) {
    log(`  ${account.login}: Python yo‘q, copy engine o‘chirilgan`)
    return null
  }
  const child = spawn(python, ['-u', path.join(process.cwd(), 'vps', 'mt5_worker.py')], {
    env: {
      ...process.env,
      MT5_LOGIN: String(account.login),
      MT5_PASSWORD: account.password || '',
      MT5_SERVER: account.server,
      MT5_TERMINAL: terminalPath || '',
      MT5_PORTABLE: portable,
      WORKER_ACTION: 'stream',
      WORKER_ROLE: account.role,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  })

  const state = { child, account, positions: [], candles: {}, pendingClosed: [], lastStreamAt: Date.now(), balance: 0, equity: null, profit: null, margin: null, freeMargin: null, marginLevel: null, ready: false, lastPositionsJson: '', lastPositionsAt: 0, positionsFailLogAt: 0 }
  workers.set(account.id, state)

  let buffer = ''
  child.stdout.on('data', (chunk) => {
    buffer += chunk
    let index
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim()
      buffer = buffer.slice(index + 1)
      if (!line) continue
      let message
      try { message = JSON.parse(line) } catch { continue }
      if (message.type === 'ready') {
        if (message.account?.terminal_trade_allowed === false || message.account?.terminal_api_disabled === true) {
          log(`  ${account.login}: terminalda Algo Trading o‘chirilgan`)
          state.ready = false
          if (tradeFlagRestarts < 2) {
            tradeFlagRestarts++
            restartAllTerminals('Algo Trading o‘chiq edi')
          } else {
            log(`  ${account.login}: Algo Trading’ni yoqib bo‘lmadi — terminalda Ctrl+E kerak`)
          }
          return
        }
        tradeFlagRestarts = 0
        state.ready = true
        state.lastStreamAt = Date.now()
        state.balance = Number(message.account?.balance) || 0
        state.currency = message.account?.currency || ''
        log(`  ${account.login}: copy engine tayyor (${message.account?.currency} ${message.account?.balance})`)
        reportStatus(account.id, 'deployed',
          `MT5 ulandi · ${account.login} · ${message.account?.currency || ''} ${Math.round(Number(message.account?.balance) || 0)}`,
          { balance: Number(message.account?.balance) || null, currency: message.account?.currency || null })
      } else if (message.type === 'positions') {
        state.positions = Array.isArray(message.positions) ? message.positions : []
        state.streamed = true
        state.lastStreamAt = Date.now()
        if (message.candles && typeof message.candles === 'object') state.candles = { ...state.candles, ...message.candles }
        if (Array.isArray(message.closed) && message.closed.length) {
          for (const item of message.closed) {
            // Kechikkan tarix shu bitimning aniqlangan yozuvini olib keladi — eskisining o‘rniga qo‘yiladi.
            state.pendingClosed = state.pendingClosed.filter((x) => x.ticket !== item.ticket)
            state.pendingClosed.push(item)
          }
        }
        if (Number.isFinite(Number(message.balance))) state.balance = Number(message.balance)
        if (Number.isFinite(Number(message.equity))) state.equity = Number(message.equity)
        if (Number.isFinite(Number(message.margin))) state.margin = Number(message.margin)
        if (Number.isFinite(Number(message.free_margin))) state.freeMargin = Number(message.free_margin)
        if (Number.isFinite(Number(message.margin_level))) state.marginLevel = Number(message.margin_level)
        if (Number.isInteger(message.trade_mode)) state.tradeMode = message.trade_mode === 2 ? 'live' : 'demo'
        state.profit = Number.isFinite(state.equity) && Number.isFinite(state.balance)
          ? state.equity - state.balance
          : state.positions.reduce((sum, item) => sum + (Number(item.profit) || 0), 0)
        // Treyderda bitim ochildi/yopildi/o'zgardi: navbatdagi taymerni kutmasdan darhol nusxalaymiz.
        if (state.account.role === 'trader') {
          const signature = state.positions.map((p) => `${p.ticket}:${p.volume}:${p.sl}:${p.tp}`).join('|')
          if (signature !== state.tradeSignature) {
            state.tradeSignature = signature
            copyTick()
          }
        }
        // Serverga pozitsiyalar: o'zgarishda darhol (nusxa oqimi tez bo'lsin), o'zgarmasa 15 soniyada bir.
        const json = JSON.stringify(reportedPositions(state))
        const now = Date.now()
        // Yopilgan bitim kelsa 15 soniyani kutmaymiz — xabar darhol ketsin.
        const newClosed = Array.isArray(message.closed) && message.closed.length > 0
        if (newClosed || json !== state.lastPositionsJson || now - state.lastPositionsAt > 15000) {
          state.lastPositionsJson = json
          state.lastPositionsAt = now
          sendPositions(account.id, state)
        }
      } else if (message.type === 'history') {
        void api(`/api/agent/accounts/${account.id}/history`, { method: 'POST', body: { deals: message.deals } })
          .catch((error) => log(`  ${account.login}: tarix yuborilmadi:`, error.message))
      } else if (message.type === 'result') {
        const key = sent.get(message.id)
        if (key) sent.delete(message.id)
        if (key) {
          inflight.delete(key)
          // O'zgarish pozitsiyalar oqimida ko'ringuncha yana bir oz kutamiz.
          pending.set(key, Date.now() + (key.includes(':open:') ? 1500 : 600))
        }
        const meta = key ? commandMeta.get(key) : null
        // Narx treydernikidan yomon: xato emas, narx qaytishini kutamiz.
        if (message.priceAway && meta) {
          const bkey = `${meta.copierId}:${meta.ticket}`
          if (!waitingEntry.has(bkey)) {
            waitingEntry.set(bkey, { ...meta, since: Date.now(), price: Number(message.price) || 0 })
            log(`  ${account.login}: narx treydernikidan yomon (${meta.traderPrice} / ${message.price}) — ${ENTRY_WAIT_MS / 1000} s kutamiz`)
          }
          pending.set(key, Date.now())
          continue
        }
        // SL/TP darajasi hozircha qo'yib bo'lmaydi: keyinroq qayta urinamiz.
        if (message.notReady) {
          pending.set(key, Date.now() + 3000)
          continue
        }
        if (message.ok && meta) {
          const st = copyStops.get(meta.copierId)?.get(meta.ticket)
          if (meta.type === 'open') {
            const bkey = `${meta.copierId}:${meta.ticket}`
            const wait = waitingEntry.get(bkey)
            if (wait && st) st.late = Math.max(1, Math.round((Date.now() - wait.since) / 1000))
            waitingEntry.delete(bkey)
          } else if (st) {
            st.traderSl = meta.traderSl
            st.traderTp = meta.traderTp
            st.until = Date.now() + STOP_SETTLE_MS
          }
          commandMeta.delete(key)
        }
        if (Array.isArray(message.results)) {
          for (const r of message.results) {
            if (!r.ok) log(`  ${account.login}: close_many xato ticket=${r.ticket} — ${r.error || r.comment || ''} (${r.retcode ?? ''})`)
          }
        }
        if (!message.ok) {
          log(`  ${account.login}: amal xatosi — ${message.error || message.comment} (${message.retcode ?? ''})`)
          if (key) {
            const count = (failures.get(key) || 0) + 1
            failures.set(key, count)
            failureAt.set(key, Date.now())
            if (count === 3) log(`  ${account.login}: ${key} — 3 marta xato, 2 daqiqadan keyin qayta urinamiz`)
          }
        } else if (key) {
          failures.delete(key)
          failureAt.delete(key)
          const requested = Number(message.requested_volume) || 0
          const used = Number(message.volume) || 0
          if (requested > 0 && used > 0 && Math.abs(requested - used) > 1e-9) {
            log(`  ${account.login}: hajm brokerga moslandi ${requested} -> ${used} lot (${message.symbol})`)
          }
        }
      }
    }
  })
  child.stderr.on('data', (chunk) => {
    const text = String(chunk).trim()
    if (text) log(`  ${account.login}: worker — ${text.slice(0, 200)}`)
  })
  // Worker oqimi tirikligini vaqti-vaqti bilan loglaymiz: ready bo'lib qolganda [copy] qatorlari
  // tushmasa, worker pozitsiyalarni yubormayapti degani (agent oynasida ko'rinadi).
  state.lastStreamLogAt = 0
  const streamWatch = setInterval(() => {
    if (!workers.has(account.id)) { clearInterval(streamWatch); return }
    if (state.ready && Date.now() - state.lastStreamLogAt > 60000) {
      state.lastStreamLogAt = Date.now()
      log(`  ${account.login}: stream ${state.positions.length} pozitsiya, oxirgi yangilanish ${Math.round((Date.now() - state.lastStreamAt) / 1000)}s oldin`)
    }
  }, 5000)
  if (typeof streamWatch.unref === 'function') streamWatch.unref()
  child.on('exit', (code) => {
    log(`  ${account.login}: copy engine to‘xtadi (kod ${code})`)
    for (const key of [...inflight.keys()]) if (key.startsWith(`${account.id}:`)) inflight.delete(key)
    workers.delete(account.id)
  })
  return state
}

function sendCommand(accountId, command, key) {
  const state = workers.get(accountId)
  if (!state?.child?.stdin?.writable) return false
  command.id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  if (key) sent.set(command.id, key)
  if (key) inflight.set(key, Date.now())
  state.child.stdin.write(JSON.stringify(command) + '\n')
  return true
}

function shouldSend(key) {
  if ((failures.get(key) || 0) >= 3) {
    // Vaqtinchalik xato (masalan Algo Trading o‘chiq) abadiy bloklamasin.
    if (Date.now() - (failureAt.get(key) || 0) > (key.includes(':modify:') ? 30000 : 120000)) {
      failures.delete(key)
      failureAt.delete(key)
    } else {
      return false
    }
  }
  // Buyruq javobsiz turganda qayta yuborilmaydi: sekin brokerda dublikat ochilib, navbat to'lib ketardi.
  if (Date.now() - (inflight.get(key) || 0) < 30000) return false
  const last = pending.get(key) || 0
  if (Date.now() - last < (key.includes(':modify:') ? 400 : key.includes(':open:') ? 500 : 3000)) return false
  pending.set(key, Date.now())
  return true
}

let pollingCommands = false
let lastCommandLogAt = 0

// XAVFSIZ: SLni ochilish narxidan foydali tomonga (0.02% bufer bilan) ko'taramiz.
// Joriy narx hali ochilishdan pastda bo'lsa, bunday SL yuborilmaydi (MT5 rad etadi).
function breakevenStop(pos) {
  const open = Number(pos.price_open) || 0
  const current = Number(pos.price_current) || 0
  if (!(open > 0)) return null
  const offset = open * 0.0002
  const round5 = (value) => Number(value.toFixed(5))
  if (Number(pos.type) === 0) {
    const sl = round5(open + offset)
    if (current > 0 && sl >= current) return null
    if (Number(pos.sl) > 0 && sl <= Number(pos.sl)) return null
    return sl
  }
  const sl = round5(open - offset)
  if (current > 0 && sl <= current) return null
  if (Number(pos.sl) > 0 && sl >= Number(pos.sl)) return null
  return sl
}

async function finishCommand(command, status, message) {
  try {
    await api(`/api/agent/commands/${encodeURIComponent(command.id)}/result`, { method: 'POST', body: { status, message } })
  } catch {}
  log(`  buyruq ${command.type} (${command.login || command.accountId}): ${message}`)
}

async function executeCommand(command) {
  const state = workers.get(command.accountId)
  if (!state?.ready) {
    // Terminal tayyor emas: natija yozmaymiz — 60 soniyadan keyin qayta olinadi.
    log(`  buyruq ${command.type} (${command.login || command.accountId}): terminal tayyor emas, keyinroq bajariladi`)
    return
  }
  try {
    const positions = commandTargets(state.positions, command)
    if (!positions.length) {
      await finishCommand(command, 'done', 'Ochiq bitim topilmadi')
      return
    }
    let sentCount = 0
    for (const pos of positions) {
      if (command.type === 'close_all' || command.type === 'close_one') {
        if (sendCommand(command.accountId, { cmd: 'close', ticket: Number(pos.ticket) }, `cmd:${command.id}`)) sentCount++
      } else if (command.type === 'breakeven') {
        const sl = breakevenStop(pos)
        if (sl == null) continue
        if (sendCommand(command.accountId, { cmd: 'modify', ticket: Number(pos.ticket), sl, tp: Number(pos.tp) || 0 }, `cmd:${command.id}`)) sentCount++
      }
    }
    if (command.type === 'close_one') {
      await finishCommand(command, sentCount ? 'done' : 'failed', sentCount ? 'Bitimni yopish buyrug‘i yuborildi' : 'Buyruq terminalga yetmadi')
    } else if (command.type === 'breakeven' && !sentCount) {
      await finishCommand(command, 'done', 'SL ko‘tarilmadi: narx ochilishdan pastda yoki SL allaqachon tepada')
    } else {
      await finishCommand(command, 'done', `${sentCount} ta bitimga buyruq yuborildi`)
    }
  } catch (error) {
    await finishCommand(command, 'failed', `Xato: ${error.message}`)
  }
}

async function pollCommands() {
  if (pollingCommands) return
  if (fs.existsSync(PAUSE_FILE)) return
  pollingCommands = true
  try {
    const data = await api('/api/agent/commands')
    const commands = Array.isArray(data.commands) ? data.commands : []
    for (const command of commands) {
      await executeCommand(command)
    }
  } catch (error) {
    if (Date.now() - lastCommandLogAt > 60000) {
      lastCommandLogAt = Date.now()
      log('  buyruqlar olinmadi:', error.message)
    }
  } finally {
    pollingCommands = false
  }
}

function copyTick() {
  if (!COPY_ENABLED) return
  if (fs.existsSync(PAUSE_FILE)) {
    if (Date.now() - lastCopyWarn > 60000) {
      lastCopyWarn = Date.now()
      log('copy: PAUSE fayli bor — nusxa to‘xtatilgan (PAUSE faylini o‘chiring)')
    }
    return
  }
  // streamed: birinchi pozitsiyalar kelmaguncha ro'yxat bo'sh ko'rinadi — unga qarab amal qilinmaydi.
  const isReady = (state) => Boolean(state.ready && state.streamed)
  const accounts = [...workers.values()].filter(isReady)
  const localTraders = accounts.filter((state) => state.account.role === 'trader')
  const remoteReady = [...remoteTraders.values()].filter((state) => state.ready)
  const traders = [...localTraders, ...remoteReady]
  const copiers = accounts.filter((state) => state.account.role === 'copier')
  if (!traders.length || !copiers.length) {
    if (Date.now() - lastCopyWarn > 60000) {
      lastCopyWarn = Date.now()
      const total = workers.size
      log(`copy: ${traders.length} treyder, ${copiers.length} follower, ${accounts.length}/${total} worker tayyor — bitta hisobni "Treyder" qilib belgilang`)
    }
    return
  }

  // Tayyor bo'lmagan treyderlar ham ro'yxatda: ularning nusxalari yopib yuborilmasligi kerak.
  const allTraders = [
    ...[...workers.values()].filter((state) => state.account.role === 'trader').map((state) => ({ state, ready: isReady(state) })),
    ...[...remoteTraders.values()].map((state) => ({ state, ready: Boolean(state.ready) })),
  ].map(({ state, ready }) => ({
    id: state.account.id,
    ready,
    positions: state.positions,
    balance: normalizeBalance(state.balance, state.currency),
  }))

  for (const copier of copiers) {
    const followed = allTraders.filter((trader) => followsTrader(copier.account, trader.id))
    if (!followed.some((trader) => trader.ready)) continue
    const openAt = (tt) => followed.some((t) => t.ready && t.positions.some((p) => Number(p.ticket) === tt))
    // Follower nusxani o'zi yopgani: bot uni qayta ochmaydi (treyder ochiq turgan bo'lsa ham).
    const stops = stopsOf(copier.account.id)
    // Agent qayta ishga tushgan bo'lsa, oldin ko'rilgan nusxalar fayldan olinadi (yopilgani qayta ochilmasin).
    const prevCopy = copier.prevCopyTickets || new Map([...stops].filter(([, st]) => st.sl !== null).map(([tt]) => [tt, 0]))
    const currentCopy = new Map()
    for (const p of copier.positions) {
      const tt = traderTicketFromComment(p.comment)
      if (tt) currentCopy.set(tt, Number(p.ticket))
    }
    for (const tt of prevCopy.keys()) {
      if (currentCopy.has(tt)) continue
      const bkey = `${copier.account.id}:${tt}`
      const sentAt = ourCloseSent.get(bkey) || 0
      if (openAt(tt) && Date.now() - sentAt > 10000 && !blockedCopies.has(bkey)) {
        blockedCopies.set(bkey, Date.now())
        saveBlockedCopies()
        log(`  [copy] follower ${copier.account.login} bitimni o'zi yopdi (treyder ${tt}) — qayta ochilmaydi`)
      }
    }
    copier.prevCopyTickets = currentCopy
    const allReady = followed.every((t) => t.ready)
    for (const bkey of [...blockedCopies.keys()]) {
      if (!bkey.startsWith(`${copier.account.id}:`)) continue
      // Treyderlardan biri javob bermayotgan bo'lsa, blok olib tashlanmaydi.
      if (allReady && !openAt(Number(bkey.split(':').pop()))) {
        blockedCopies.delete(bkey)
        saveBlockedCopies()
      }
    }
    for (const [bkey, wait] of [...waitingEntry]) {
      if (wait.copierId !== copier.account.id || !allReady || openAt(wait.ticket)) continue
      waitingEntry.delete(bkey)
      reportSkipped(copier.account.id, wait, 'closed')
    }
    if (allReady) for (const tt of [...stops.keys()]) if (!openAt(tt) && !currentCopy.has(tt)) stops.delete(tt)
    const blockedTickets = new Set(
      [...blockedCopies.keys()].filter((k) => k.startsWith(`${copier.account.id}:`)).map((k) => Number(k.split(':').pop())),
    )
    const lot = {
      ...COPY_LOT,
      max: Number(copier.account.maxLot) > 0 ? Number(copier.account.maxLot) : COPY_LOT.max,
      mode: copier.account.lotMode || 'proportional',
      value: Number(copier.account.lotValue) || 0,
    }
    let actions = planFollower(followed, copier.positions, {
      followerBalance: normalizeBalance(copier.balance, copier.currency),
      weights: copier.account.followWeights,
      ownerOf,
      lot,
      blockedTickets,
      stops,
      now: Date.now(),
    })
    // Obunasi yo'q pullik treyderdan yangi bitim ochilmaydi (ochiq nusxalar boshqarilaveradi).
    const locked = new Set(copier.account.lockedTraderIds || [])
    if (locked.size) actions = actions.filter((action) => action.type !== 'open' || !locked.has(ownerOf.get(Number(action.traderTicket))))
    // Pauza: yangi bitim ochilmaydi va o'zgartirilmaydi, lekin treyder yopsa nusxa ham yopiladi.
    if (copier.account.paused) actions = actions.filter((action) => action.type === 'close' || action.type === 'detached')
    const closeTickets = []
    const closeTraderTickets = []
    for (const action of actions) {
      if (action.type === 'close') {
        closeTickets.push(Number(action.followerTicket))
        closeTraderTickets.push(Number(action.traderTicket))
        log(`  [copy] close ${action.symbol} ${action.traderTicket} -> ${copier.account.login}`)
        continue
      }
      if (action.type === 'detached') {
        const st = stops.get(action.traderTicket)
        if (st && !st.told) {
          st.told = true
          log(`  [copy] ${action.symbol} ${action.traderTicket}: treyder yopdi, ${copier.account.login} nusxasida o'z SL/TP bor - ochiq qoldi`)
          reportDetached(copier.account.id, action)
        }
        continue
      }
      const key = `${copier.account.id}:${action.type}:${action.traderTicket}`
      const bkey = `${copier.account.id}:${action.traderTicket}`
      const wait = action.type === 'open' ? waitingEntry.get(bkey) : null
      // 1 daqiqa o'tdi yoki treyder SL ni surdi: bu bitim endi ochilmaydi.
      const slMoved = wait && Math.abs(Number(action.sl) - Number(wait.sl)) > 1e-8
      if (wait && (slMoved || Date.now() - wait.since >= ENTRY_WAIT_MS)) {
        waitingEntry.delete(bkey)
        blockedCopies.set(bkey, Date.now())
        saveBlockedCopies()
        log(`  [copy] ${action.symbol} ${action.traderTicket} -> ${copier.account.login} ochilmadi (${slMoved ? 'treyder SL ni surdi' : 'narx qaytmadi'})`)
        reportSkipped(copier.account.id, wait, slMoved ? 'sl-moved' : 'timeout')
        continue
      }
      if (!shouldSend(key)) continue
      const label = `${action.type} ${action.symbol} ${action.traderTicket}`
      if (COPY_DRY) {
        log(`  [copy dry] ${label} -> ${copier.account.login}`)
        continue
      }
      if (action.type === 'open') {
        commandMeta.set(key, {
          type: 'open', copierId: copier.account.id, ticket: action.traderTicket, symbol: action.symbol,
          side: action.side, traderPrice: action.price, sl: action.sl,
        })
        stops.set(action.traderTicket, newStopState(action.sl, action.tp))
        sendCommand(copier.account.id, {
          cmd: 'open', symbol: action.symbol, side: action.side, volume: action.volume,
          sl: action.sl, tp: action.tp, traderPrice: action.price, comment: action.comment,
          limit: entryLimit(action.side, action.price, Boolean(wait), action.symbol),
        }, key)
        if (!wait) log(`  [copy] ${label} ${action.volume} lot -> ${copier.account.login}`)
      } else if (action.type === 'modify') {
        commandMeta.set(key, { type: 'modify', copierId: copier.account.id, ticket: action.traderTicket, traderSl: action.traderSl, traderTp: action.traderTp })
        sendCommand(copier.account.id, { cmd: 'modify', ticket: action.followerTicket, sl: action.sl, tp: action.tp, exact: true }, key)
        log(`  [copy] modify SL/TP ${label} -> ${copier.account.login}`)
      }
    }
    // Yopishlar bitta buyruq bilan: worker hammasini ketma-ket, pauzasiz yopadi (bir vaqtda degani).
    if (closeTickets.length) {
      if (COPY_DRY) {
        for (const t of closeTickets) log(`  [copy dry] close ${t} -> ${copier.account.login}`)
      } else {
        const batchKey = `${copier.account.id}:close_many:${closeTickets.join(',')}`
        if (shouldSend(batchKey)) {
          const sentOk = sendCommand(copier.account.id, { cmd: 'close_many', tickets: closeTickets }, batchKey)
          if (sentOk) for (const tt of closeTraderTickets) ourCloseSent.set(`${copier.account.id}:${tt}`, Date.now())
          log(`  [copy] close_many ${closeTickets.length} ta bitim -> ${copier.account.login}`)
        }
      }
    }
  }
  saveCopyStops()
}

async function main() {
  if (!TOKEN) {
    console.error('MT5_AGENT_TOKEN yo‘q. Ilovadagi «Agent tokeni» bo‘limidan token oling yoki master token qo‘ying.')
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

  // Eski terminal oynalari yopiladi: ularning common.ini si eski (Algo Trading
  // o'chiq) bo'lishi mumkin. Yangi oyna patchni o'qib, trading yoniq ochiladi.
  if (!DRY) {
    killAllTerminals()
    await new Promise((resolve) => setTimeout(resolve, 4000))
    pruneTerminalCopies()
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
    for (const [, state] of workers) {
      try { state.child?.kill() } catch {}
    }
    releaseLock()
    process.exit(0)
  }
  process.on('SIGINT', () => stop('SIGINT'))
  process.on('SIGTERM', () => stop('SIGTERM'))

  const copyTimer = setInterval(copyTick, Number(process.env.MT5_COPY_INTERVAL_MS || 150))
  if (typeof copyTimer.unref === 'function') copyTimer.unref()
  const commandTimer = setInterval(() => { void pollCommands() }, 1500)
  if (typeof commandTimer.unref === 'function') commandTimer.unref()
  const remoteTimer = setInterval(() => { void pollRemoteTraders() }, 1000)
  if (typeof remoteTimer.unref === 'function') remoteTimer.unref()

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
