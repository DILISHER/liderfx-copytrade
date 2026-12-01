// Backendga ixtiyoriy ulanish. Demo rejimi VITE_API_BASE bo'lmasa ham ishlaydi.
// initDataUnsafe ishonchsiz; server initData ni HMAC bilan tekshiradi.

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

export interface BackendSession {
  ok: boolean
  session: string
  user: {
    id: number
    username: string | null
    first_name: string | null
    last_name: string | null
    photo_url: string | null
    language_code: string | null
  }
}

export async function loginWithTelegram(initData: string): Promise<BackendSession> {
  if (!API_BASE) throw new Error('VITE_API_BASE sozlanmagan')
  const response = await fetch(`${API_BASE}/api/auth/telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Telegram auth muvaffaqiyatsiz')
  return data as BackendSession
}

export async function backendGetState(session: string, key: string): Promise<unknown> {
  const response = await fetch(`${API_BASE}/api/state/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${session}` },
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'State olib bo‘lmadi')
  return data.value
}

export async function backendPutState(session: string, key: string, value: unknown): Promise<void> {
  const response = await fetch(`${API_BASE}/api/state/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session}` },
    body: JSON.stringify({ value }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'State saqlanmadi')
}

export interface ReadOnlyMarket {
  ok: true
  exchange: string
  symbol: string
  price: number
  changePct24h: number
  volume24h: number | null
  source: string
  fetchedAt: string
  readOnly: true
}

export async function getReadOnlyMarket(exchange: string, symbol: string): Promise<ReadOnlyMarket> {
  if (!API_BASE) throw new Error('VITE_API_BASE sozlanmagan')
  const clean = symbol.replace(/\//g, '-').replace(/\s+/g, '').toUpperCase()
  const response = await fetch(`${API_BASE}/api/market/${encodeURIComponent(exchange)}/${encodeURIComponent(clean)}`)
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Marketdata olinmadi')
  return data as ReadOnlyMarket
}
