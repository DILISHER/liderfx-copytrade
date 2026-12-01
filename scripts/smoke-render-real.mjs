// Real Telegram WebApp.initData -> Render /api/auth/telegram -> /api/state smoke.
// TELEGRAM_INIT_DATA faqat env; qiymat chop etilmaydi. Server BOT_TOKEN bilan tekshiradi.
const base = process.env.RENDER_API_URL || 'https://liderfx-copytrade-backend.onrender.com'
const initData = process.env.TELEGRAM_INIT_DATA
const origin = process.env.TELEGRAM_ORIGIN || 'https://liderfx-copytrade.netlify.app'

if (!initData) {
  console.error('TELEGRAM_INIT_DATA kerak')
  process.exit(1)
}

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
  await api(`/api/state/${key}`, 'PUT', { value: 4321.98 }, session)
  const saved = await api(`/api/state/${key}`, 'GET', undefined, session)
  if (saved.value !== 4321.98) throw new Error('State roundtrip noto‘g‘ri')
  console.log(`✅ Real Telegram smoke: health=${health.ok}, user=${auth.user.id}, state=${saved.value}`)
} finally {
  await api(`/api/state/${key}`, 'PUT', { value: original }, session).catch(() => {})
}
