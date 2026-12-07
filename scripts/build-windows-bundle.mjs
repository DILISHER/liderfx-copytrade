// Builds dist/liderfx-mt5-windows.zip: everything a Windows PC needs to run
// the PC agent (mini-VPS): Node, agent, optional relay, EA.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const stage = path.join(root, 'dist', 'liderfx-mt5-windows')
const zipPath = path.join(root, 'dist', 'liderfx-mt5-windows.zip')

const files = [
  ['windows/start-agent.bat', 'windows/1-AGENT.bat'],
  ['windows/start-relay.bat', 'windows/2-RELAY.bat'],
  ['windows/setup-ea.bat', 'windows/3-EA.bat'],
  ['vps/agent.mjs', 'vps/agent.mjs'],
  ['scripts/relay-env.mjs', 'scripts/relay-env.mjs'],
  ['scripts/install-node.ps1', 'scripts/install-node.ps1'],
  ['scripts/mt5-vps-setup.ps1', 'scripts/mt5-vps-setup.ps1'],
  ['server/mt5-copy.mjs', 'server/mt5-copy.mjs'],
  ['mql5/CopyTradeBridge.mq5', 'mql5/CopyTradeBridge.mq5'],
]

const readme = `LiderFX - kompyuterni mini-VPS qilish (Windows)
================================================

Bu to'plam bitta kompyuterni 24/7 "server"ga aylantiradi.
Telefonda hech narsa o'zgarmaydi: treyder ham, copier ham faqat Mini App.

1) Render (bir marta)
   - Render -> liderfx-copytrade-backend -> Environment
   - Add Environment Variable:
       Key:   MT5_AGENT_TOKEN
       Value: uzun tasodifiy matn (masalan 40+ belgi)
   - Save -> redeploy tugaguncha kuting.

2) MT5 (bir marta)
   - MetaTrader 5 ni o'rnating, broker hisobiga kiring (File -> Login to Trade Account).

3) windows\\1-AGENT.bat ni ikki marta bosing.
   - Node.js yo'q bo'lsa, Windows ruxsat so'raydi -> Yes.
   - "Agent token:" so'raganda 1-qadamdagi qiymatni qo'ying.
   - MT5 topilmasa, terminal64.exe yo'lini yozing.
   - Qora oynada "backend: N ta hisob" chiqadi.
   - Bu oynani YOPMANG. To'xtatish: Ctrl+C.

4) Telefon: Mini App -> Menyu -> Account and security -> MT5 hisobni ulash
   - Rol, account turi, login, server, parolni kiriting.
   - 15 soniya ichida holat "Ishlayapti" bo'ladi.
   - Kompyuterda shu hisob uchun alohida MT5 terminal ochiladi.

Muhim
------
- Kompyuter uxlamasa va o'chmasa ishlaydi. Uxlasa - kopiya to'xtaydi.
- Windows: Settings -> System -> Power -> Sleep = "Never" qiling.
- Hozir order yuborilmaydi (DRY_RUN); EA hali OrderSend qilmaydi.
- Parol faqat jarayon xotirasida; agent.env faqat tokenni saqlaydi.
- Secret/token hech kimga bermang va skrinshotga olmang.

Ixtiyoriy: relay + EA
----------------------
windows\\2-RELAY.bat va windows\\3-EA.bat - signal oqimini sinash uchun.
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
