// Builds dist/liderfx-mt5-windows.zip: everything a Windows PC needs to run
// the PC agent (mini-VPS): Node, agent, optional relay, EA.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const stage = path.join(root, 'dist', 'liderfx-mt5-windows')
const zipPath = path.join(root, 'dist', 'liderfx-mt5-windows.zip')
const downloadsDir = path.join(root, 'downloads')

const files = [
  ['windows/1-OCHISH.bat', 'windows/1-OCHISH.bat'],
  ['windows/2-AGENT-LOG.bat', 'windows/2-AGENT-LOG.bat'],
  ['windows/3-TOXTATISH.bat', 'windows/3-TOXTATISH.bat'],
  ['windows/start-agent.bat', 'windows/6-AGENT-QOLDA.bat'],
  ['windows/7-PYTHON.bat', 'windows/7-PYTHON.bat'],
  ['windows/8-TEST-ORDER.bat', 'windows/8-TEST-ORDER.bat'],
  ['vps/mt5_worker.py', 'vps/mt5_worker.py'],
  ['vps/history.py', 'vps/history.py'],
  ['vps/close_tracker.py', 'vps/close_tracker.py'],
  ['vps/find_broker.py', 'vps/find_broker.py'],
  ['vps/liderfx_symbols.py', 'vps/liderfx_symbols.py'],
  ['vps/copy.mjs', 'vps/copy.mjs'],
  ['scripts/install-python.ps1', 'scripts/install-python.ps1'],
  ['windows/start-relay.bat', 'windows/4-RELAY.bat'],
  ['windows/setup-ea.bat', 'windows/5-EA.bat'],
  ['vps/agent.mjs', 'vps/agent.mjs'],
  ['scripts/pc-wizard.ps1', 'scripts/pc-wizard.ps1'],
  ['scripts/relay-env.mjs', 'scripts/relay-env.mjs'],
  ['scripts/install-node.ps1', 'scripts/install-node.ps1'],
  ['scripts/mt5-vps-setup.ps1', 'scripts/mt5-vps-setup.ps1'],
  ['server/mt5-copy.mjs', 'server/mt5-copy.mjs'],
  ['mql5/CopyTradeBridge.mq5', 'mql5/CopyTradeBridge.mq5'],
]

const readme = `LiderFX - kompyuterni mini-VPS qilish (Windows)
================================================

Telefon o'zgarmaydi: treyder ham, copier ham faqat Mini App.

1) Render (bir marta)
   - Runtime: Node
   - liderfx-copytrade-backend -> Environment -> Add Environment Variable
       Key:   MT5_AGENT_TOKEN
       Value: 40+ belgili tasodifiy matn
   - Save -> "Deploying..." tugab, "Live" bo'lishini kuting.

2) MT5 (bir marta)
   - MetaTrader 5 ni o'rnating: https://www.metatrader5.com/en/download
   - Terminalni ochib: File -> Login to Trade Account (demo hisob).

3) windows\\1-OCHISH.bat ni ikki marta bosing.
   U o'zi:
     [1/6] Node.js ni tekshiradi/o'rnatadi (ruxsat so'raydi)
     [2/6] tokenni so'raydi va backendda tekshiradi
     [3/6] MT5 terminalini topadi
     [4/6] uxlamaslikni yoqadi (powercfg)
     [5/6] sozlamalarni saqlaydi
     [6/6] avtostart yaratadi va agentni ochadi
   Qora oyna YOPILMAYDI. Yopilsa - kopiya to'xtaydi.

4) Telefon: Mini App -> Menyu -> Account and security -> MT5 hisobni ulash
   - Rol, Demo, login, server, parol.
   - 15 soniya ichida holat "Ishlayapti".
   - Kompyuterda shu hisob uchun alohida MT5 oynasi ochiladi.

Copy engine (avtomatik)
-----------------------
Ikkita hisob ulangach (bitta Treyder, bitta Follower) agent ikkala terminalga
ulanadi va treyder pozitsiyalarini followerda takrorlaydi:
  - lot = treyder loti x (follower balansi / treyder balansi), 0.01-5
  - SL/TP o'zgarishi ham ko'chadi
  - treyder yopsa - follower ham yopadi
  - demo/live/prop — har qanday hisob turi nusxalanadi (sinov demo hisoblarda)
  - to'xtatish: %LOCALAPPDATA%\LiderFX\PAUSE faylini yarating

Boshqa fayllar
--------------
2-AGENT-LOG.bat  - agent logini jonli ko'rish (xato bo'lsa shu yerdan)
3-TOXTATISH.bat  - agentni to'xtatish
4-RELAY.bat      - signal relay (ixtiyoriy, sinov uchun)
5-EA.bat         - EA o'rnatish (ixtiyoriy)
6-AGENT-QOLDA.bat- agentni qo'lda qayta ishga tushirish (xato bo'lsa shu)
7-PYTHON.bat     - Python + MetaTrader5 (order yuborish uchun, bir marta)
8-TEST-ORDER.bat - follower hisobda 0.01 lot sinov orderi

Muhim
------
- Kompyuter uxlamasligi va o'chmasligi kerak. Quvvat: Settings -> Power -> Sleep = Never.
- Hozir order avtomatik yuborilmaydi: EA OrderSend qismi hali yozilmagan.
- Parol faqat jarayon xotirasida; agent.env faqat token va MT5 yo'lini saqlaydi.
- Token va parolni hech kimga bermang, skrinshotga olmang.
`;

fs.rmSync(stage, { recursive: true, force: true })
for (const [from, to] of files) {
  const target = path.join(stage, to)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(path.join(root, from), target)
}
fs.writeFileSync(path.join(stage, 'README.txt'), readme, 'utf8')
fs.rmSync(zipPath, { force: true })
execFileSync('zip', ['-qr', zipPath, 'liderfx-mt5-windows'], { cwd: path.join(root, 'dist') })

fs.mkdirSync(downloadsDir, { recursive: true })
fs.copyFileSync(zipPath, path.join(downloadsDir, 'liderfx-mt5-windows.zip'))
fs.copyFileSync(path.join(root, 'windows', 'LiderFX-ornatish.bat'), path.join(downloadsDir, 'LiderFX-ornatish.bat'))

const size = fs.statSync(zipPath).size
console.log(`✅ ${path.relative(root, zipPath)} (${(size / 1024).toFixed(1)} KB)`)
