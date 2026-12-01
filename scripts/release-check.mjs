// Bepul release smoke: build + backend tests + public health. Maxfiy token ishlatilmaydi.
import { spawnSync } from 'node:child_process'

function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`)
}

const viteApiBase = process.env.VITE_API_BASE || 'https://liderfx-copytrade-backend.onrender.com'
const renderApi = process.env.RENDER_API_URL || 'https://liderfx-copytrade-backend.onrender.com'

console.log('→ npm run build')
run('npm', ['run', 'build'], { VITE_API_BASE: viteApiBase })

console.log('→ npm run test:backend')
run('npm', ['run', 'test:backend'])

console.log('→ backend health + read-only market + public app')
const backendHealth = await fetch(`${renderApi}/api/health`).then((r) => r.json())
if (!backendHealth.ok) throw new Error('Backend health not ok')

const market = await fetch(`${renderApi}/api/market`).then((r) => r.json())
if (!market.ok) throw new Error('Read-only market not ok')

const app = await fetch('https://liderfx-copytrade.netlify.app/').then((r) => ({ status: r.status }))
if (app.status !== 200) throw new Error('Netlify app not 200')

console.log('✅ Free release check: build + backend tests + health + market + Netlify 200')
