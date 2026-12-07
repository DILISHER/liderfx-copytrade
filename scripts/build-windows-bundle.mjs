// Builds dist/liderfx-mt5-windows.zip: everything a Windows PC needs to run
// the local relay and install the EA, without Node modules or secrets.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const stage = path.join(root, 'dist', 'liderfx-mt5-windows')
const zipPath = path.join(root, 'dist', 'liderfx-mt5-windows.zip')

const files = [
  ['windows/start-relay.bat', 'windows/1-RELAY.bat'],
  ['windows/setup-ea.bat', 'windows/2-EA.bat'],
  ['scripts/relay-env.mjs', 'scripts/relay-env.mjs'],
  ['scripts/install-node.ps1', 'scripts/install-node.ps1'],
  ['scripts/mt5-vps-setup.ps1', 'scripts/mt5-vps-setup.ps1'],
  ['server/mt5-copy.mjs', 'server/mt5-copy.mjs'],
  ['mql5/CopyTradeBridge.mq5', 'mql5/CopyTradeBridge.mq5'],
]

const readme = `LiderFX MT5 - Windows uchun tayyor to'plam
===========================================

1) MT5 terminalni oching va brokerga kiring:
   File -> Login to Trade Account.

2) windows\\1-RELAY.bat ni ikki marta bosing.
   - Node.js yo'q bo'lsa, Windows ruxsat so'raydi -> Yes bering.
   - Qora oynada "Manzil: http://localhost:8791" va "Secret: ..." chiqadi.
   - Bu oynani YOPMANG. To'xtatish: Ctrl+C.

3) MT5 ichida: Tools -> Options -> Expert Advisors
   - "Allow WebRequest for listed URL" ni belgilang
   - http://localhost:8791 ni qo'shing (Add) -> OK

4) windows\\2-EA.bat ni ikki marta bosing, savolda "trader" deb yozing.
   - EA: MQL5\\Experts\\LiderFX\\CopyTradeBridge.mq5
   - Preset: MQL5\\Presets\\CopyTradeBridge.trader.set
   - MetaEditor topilsa, avtomatik kompilyatsiya qilinadi.

5) MT5: Navigator (Ctrl+N) -> Expert Advisors -> CopyTradeBridge
   -> EURUSD chartga tashlang -> Inputs -> Load -> CopyTradeBridge.trader.set -> OK

Tekshirish:
   MT5 da kichik demo trade oching (0.01 lot). 1-oynada xato chiqmasligi kerak.

Muhim:
   - MT5 paroli faqat terminal oynasida kiritiladi, bu to'plamda saqlanmaydi.
   - Hozir DRY_RUN: EA event yuboradi, follower hisobida order ochilmaydi.
   - Secret ni hech kimga bermang va skrinshotga olmang.
`

fs.rmSync(stage, { recursive: true, force: true })
for (const [from, to] of files) {
  const target = path.join(stage, to)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(path.join(root, from), target)
}
fs.writeFileSync(path.join(stage, 'README.txt'), readme, 'utf8')
fs.rmSync(zipPath, { force: true })
execFileSync('zip', ['-qr', zipPath, 'liderfx-mt5-windows'], { cwd: path.join(root, 'dist') })

const size = fs.statSync(zipPath).size
console.log(`✅ ${path.relative(root, zipPath)} (${(size / 1024).toFixed(1)} KB)`)
