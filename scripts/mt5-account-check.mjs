// MT5 account form check + EA preset generator.
// Parol QABUL QILINMAYDI va SAQLANMAYDI: MT5 paroli faqat terminalning
// File -> Login oynasiga yoziladi. Bu skript faqat login/server/rol/relay tekshiradi
// va EA uchun .set preset yozadi (/tmp/opencode, chmod 600).
import fs from 'node:fs'
import path from 'node:path'

const env = process.env
const login = (env.MT5_LOGIN || '').trim()
const server = (env.MT5_SERVER || '').trim()
const roleRaw = (env.MT5_ROLE || 'trader').trim().toLowerCase()
const typeRaw = (env.MT5_ACCOUNT_TYPE || 'demo').trim().toLowerCase()

const roleMap = {
  trader: 'trader', treyder: 'trader', treydr: 'trader', 'трейдер': 'trader', signal: 'trader',
  copier: 'copier', copy: 'copier', kopi: 'copier', 'copy-trader': 'copier', 'copy_trader': 'copier', oddiy: 'copier', follower: 'copier',
}
const typeMap = {
  demo: 'demo', 'демо': 'demo', test: 'demo',
  live: 'live', real: 'live', 'реал': 'live',
  prop: 'prop', propfirm: 'prop', 'prop-firm': 'prop', 'prop firm': 'prop',
}
const role = roleMap[roleRaw] ?? ''
const accountType = typeMap[typeRaw] ?? ''
const relayUrl = (env.MT5_RELAY_URL || 'http://localhost:8791').trim().replace(/\/+$/, '')
const secret = env.MT5_WEBHOOK_SECRET || ''
const terminalPath = (env.MT5_TERMINAL_PATH || '').trim()
const live = (env.MT5_LIVE || 'false').trim().toLowerCase() === 'true'
const userId = (env.MT5_USER_ID || '755196318').trim()
const traderId = (env.MT5_TRADER_ID || 'tm').trim()

const errors = []
if (!/^\d{4,12}$/.test(login)) errors.push('MT5_LOGIN 4-12 xonali raqam bo‘lishi kerak')
if (server.length < 3) errors.push('MT5_SERVER bo‘sh (masalan Broker-Demo)')
if (!role) errors.push(`MT5_ROLE: 'trader' yoki 'copier' (kiritildi: "${roleRaw}")`)
if (!accountType) errors.push(`MT5_ACCOUNT_TYPE: 'demo', 'live' yoki 'prop' (kiritildi: "${typeRaw}")`)
if (!/^https?:\/\//.test(relayUrl)) errors.push('MT5_RELAY_URL http(s) bilan boshlanishi kerak')
if (secret.length < 16) errors.push('MT5_WEBHOOK_SECRET juda qisqa (kamida 16 belgi)')

const mask = (value) => value.length <= 4 ? '*'.repeat(value.length) : `${value.slice(0, 2)}${'*'.repeat(Math.max(2, value.length - 4))}${value.slice(-2)}`

if (errors.length) {
  console.error('❌ Forma to‘liq emas:')
  for (const error of errors) console.error(` - ${error}`)
  process.exit(1)
}

const warnings = []
if (accountType === 'live' && !live) warnings.push('Account live, lekin MT5_LIVE=false: EA hech qanday order yubormaydi (DRY_RUN).')
if (accountType === 'live' && live) warnings.push('LIVE + MT5_LIVE=true: faqat kichik lot bilan birinchi sinov.')
if (/localhost|127\.0\.0\.1/.test(relayUrl)) warnings.push("Relay localhost: Windows VPS'dan bu manzilga yetib bo‘lmaydi.")
if (terminalPath && !fs.existsSync(terminalPath)) warnings.push(`Terminal yo‘li topilmadi: ${terminalPath}`)

const roll = role === 'trader' ? 'Treyder terminali (signallar manbasi)' : 'Copy terminali (signallarni qabul qiladi)'
const presetName = `CopyTradeBridge.${role}.set`
const presetPath = path.join('/tmp/opencode', presetName)

const preset = [
  '; LiderFX own MT5 bridge preset',
  '; Bu faylda relay secret bor. VPS ga ko‘chirgandan keyin o‘chiring.',
  `WebServerUrl=${relayUrl}`,
  `WebSecret=${secret}`,
  `TraderId=${traderId}`,
  `UserId=${role === 'trader' ? traderId : userId}`,
  `EnableLiveTrading=${live && !/localhost|127\.0\.0\.1/.test(relayUrl) ? 'true' : 'false'}`,
  `DryRun=${live && !/localhost|127\.0\.0\.1/.test(relayUrl) ? 'false' : 'true'}`,
  'RequireManualConfirm=true',
  'TimerSeconds=1',
  'MaxLot=0.1',
  'MinLot=0.01',
  'LotStep=0.01',
  'MaxRiskPercent=1.0',
  'MaxSlippage=10',
  'MaxSpread=50',
  'CopySlTp=true',
  '',
].join('\r\n')

fs.mkdirSync('/tmp/opencode', { recursive: true })
fs.writeFileSync(presetPath, preset, { mode: 0o600 })
try { fs.chmodSync(presetPath, 0o600) } catch {}

console.log('✅ MT5 account formasi to‘g‘ri')
console.log(`Login: ${mask(login)} · ${login.length} raqam`)
console.log(`Server: ${server}`)
console.log(`Account type: ${accountType} · Rol: ${role} (${roll})`)
console.log(`Relay: ${relayUrl}`)
console.log(`Live: ${live ? 'true' : 'false'} · DryRun: ${live ? 'false' : 'true'} · ManualConfirm: true`)
console.log(`Terminal: ${terminalPath || 'ko‘rsatilmagan'}`)
console.log(`Preset: ${presetPath} (chmod 600, secret bilan)`)
console.log('Parol saqlanmadi: MT5 paroli faqat terminalning File → Login oynasida kiritiladi.')
for (const warning of warnings) console.log(`⚠️  ${warning}`)
