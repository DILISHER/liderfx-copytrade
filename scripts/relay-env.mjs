// Creates/reads the local relay secret file for the Windows launcher.
// Usage: node scripts/relay-env.mjs "%LOCALAPPDATA%\LiderFX\relay.env"
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const file = process.argv[2] || path.join(process.env.LOCALAPPDATA || '.', 'LiderFX', 'relay.env')
const dir = path.dirname(file)

if (!fs.existsSync(file)) {
  fs.mkdirSync(dir, { recursive: true })
  const secret = crypto.randomBytes(24).toString('hex')
  fs.writeFileSync(file, `MT5_WEBHOOK_SECRET=${secret}\r\n`, { mode: 0o600 })
  try { fs.chmodSync(file, 0o600) } catch {}
}

const content = fs.readFileSync(file, 'utf8')
const match = content.match(/^MT5_WEBHOOK_SECRET=(.+)$/m)
const secret = match ? match[1].trim() : ''
if (secret.length < 16) {
  console.error(`Secret topilmadi yoki juda qisqa: ${file}`)
  process.exit(1)
}
console.log(`Secret fayli: ${file}`)
console.log(`Secret: ${secret}`)
