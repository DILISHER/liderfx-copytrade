// Render backend synthetic smoke: Telegram signed initData + /api/state + restore.
// BOT_TOKEN faqat env; server BOT_TOKEN bilan bir xil bo'lishi kerak. Real pul yo'q.
import { sign } from '@telegram-apps/init-data-node'

const base = process.env.RENDER_API_URL || 'https://liderfx-copytrade-backend.onrender.com'
const token = process.env.BOT_TOKEN
if (!token) {
  console.error('BOT_TOKEN kerak')
  process.exit(1)
}

const origin = process.env.TELEGRAM_ORIGIN || 'https://liderfx-copytrade.netlify.app'
const userId = 123
const initData = sign({ user: { id: userId, first_name: 'Smoke' } }, token, new Date())

async function api(path, method = 'GET', body, session) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      ...(session ? { Authorization: `Bearer ${session}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok === false) throw new Error(`${method} ${path}: ${response.status} ${data.error ?? ''}`)
  return data
}

const health = await api('/api/health')
const auth = await api('/api/auth/telegram', 'POST', { initData })
const session = auth.session
const key = 'ct_balance_v1'
const before = await api(`/api/state/${key}`, 'GET', undefined, session)
const original = before.value ?? null

try {
  await api(`/api/state/${key}`, 'PUT', { value: 12345.67 }, session)
  const saved = await api(`/api/state/${key}`, 'GET', undefined, session)
  if (saved.value !== 12345.67) throw new Error('State roundtrip noto‘g‘ri')
  console.log(`✅ Render smoke: health=${health.ok}, auth=${auth.user.id}, state=${saved.value}`)
} finally {
  await api(`/api/state/${key}`, 'PUT', { value: original }, session).catch(() => {})
}
