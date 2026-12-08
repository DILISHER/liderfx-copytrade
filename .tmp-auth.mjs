import crypto from 'node:crypto'
const token = process.env.BOT_TOKEN
const user = { id: 755196318, first_name: 'Debug', username: 'debug' }
const params = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user) }
const dcs = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('\n')
const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest()
const hash = crypto.createHmac('sha256', secret).update(dcs).digest('hex')
const initData = new URLSearchParams({ ...params, hash }).toString()
const base = 'https://liderfx-copytrade-backend.onrender.com'
const r = await fetch(base + '/api/auth/telegram', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData }) })
const d = await r.json()
console.log('auth', r.status, d.ok, d.error || '')
if (d.session) {
  const a = await fetch(base + '/api/mt5/accounts', { headers: { Authorization: 'Bearer ' + d.session } })
  const ad = await a.json()
  console.log('accounts', a.status, (ad.accounts || []).map((x) => ({ role: x.role, status: x.status, balance: x.balance, currency: x.currency, lot: [x.lotMode, x.lotValue, x.maxLot] })))
}
