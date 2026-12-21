// Backend bilan ulanish. VITE_API_BASE bo'sh bo'lsa, so'rovlar shu domenning o'ziga
// (same-origin) ketadi — Mini App backend ichidan tarqatilganda shu rejim ishlaydi.
// initDataUnsafe ishonchsiz; server initData ni HMAC bilan tekshiradi.

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

// Server javob bermasa so'rov cheksiz osilib qolmasin (bepul server uyg'onishi ~30 s).
const fetch: typeof window.fetch = (input, init) =>
  window.fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(25000) })

let currentSession = ''
export function getBackendSession(): string { return currentSession }

const sessionWaiters = new Set<(session: string) => void>()
// Telegram'siz (brauzerda) ochilganda sessiya hech qachon kelmaydi — 30 s kutmasdan darhol qaytamiz.
function hasTelegramInitData(): boolean {
  try {
    return Boolean((window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData)
  } catch { return false }
}
export function waitForBackendSession(timeoutMs = 30000): Promise<string> {
  if (currentSession) return Promise.resolve(currentSession)
  if (!hasTelegramInitData()) return Promise.resolve('')
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => { sessionWaiters.delete(onReady); resolve(currentSession) }, timeoutMs)
    const onReady = (session: string) => { window.clearTimeout(timer); sessionWaiters.delete(onReady); resolve(session) }
    sessionWaiters.add(onReady)
  })
}
function notifySessionReady() {
  for (const fn of [...sessionWaiters]) fn(currentSession)
}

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
  const response = await fetch(`${API_BASE}/api/auth/telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Telegram auth muvaffaqiyatsiz')
  currentSession = data.session
  notifySessionReady()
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
  const clean = symbol.replace(/\//g, '-').replace(/\s+/g, '').toUpperCase()
  const response = await fetch(`${API_BASE}/api/market/${encodeURIComponent(exchange)}/${encodeURIComponent(clean)}`)
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Marketdata olinmadi')
  return data as ReadOnlyMarket
}

const CURRENCY_RATES: Record<string, number> = { USD: 1, EUR: 1.08, GBP: 1.27, CHF: 1.13, AUD: 0.66, CAD: 0.74, NZD: 0.61, JPY: 0.0066 }

export function currencyFactor(currency: string | null | undefined): number {
  const c = String(currency || '').toUpperCase().trim()
  if (!c) return 1
  if (c === 'USC' || c.endsWith('CENT') || c.endsWith('CENTS')) return 0.01
  if (c === 'EUC') return 0.0108
  if (c === 'GBPC') return 0.0127
  if (Object.prototype.hasOwnProperty.call(CURRENCY_RATES, c)) return CURRENCY_RATES[c]
  return 1
}

export function normalizeBalance(balance: number | null | undefined, currency: string | null | undefined): number {
  const b = Number(balance)
  return Number.isFinite(b) ? b * currencyFactor(currency) : NaN
}

export interface Mt5Position {
  ticket: number
  symbol: string
  type: number // 0 = buy, 1 = sell
  volume: number
  price_open: number
  price_current: number
  sl: number
  tp: number
  profit: number
  magic: number
  comment: string
}

export interface Mt5Account {
  id: string
  role: 'trader' | 'copier'
  login: string
  loginMasked: string
  server: string
  accountType: 'demo' | 'live' | 'prop'
  status: 'pending' | 'deployed' | 'error' | 'stopped'
  statusMessage: string | null
  lotMode: 'proportional' | 'fixed' | 'percent'
  lotValue: number
  maxLot: number
  balance: number | null
  currency: string | null
  followTraderIds?: string[]
  paused?: boolean
  positions?: Mt5Position[]
  equity?: number | null
  profit?: number | null
  margin?: number | null
  freeMargin?: number | null
  marginLevel?: number | null
  positionsUpdatedAt?: string | null
  createdAt: string
  updatedAt: string
}

function authHeaders(): Record<string, string> {
  if (!currentSession) throw new Error('Telegram Mini App ichida oching')
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${currentSession}` }
}

// Kesh: sahifaga qayta kirilganda oxirgi ma'lumot darhol ko'rinadi, yangisi fonda olinadi.
// Bir vaqtda kelgan bir xil so'rovlar bitta so'rovga birlashtiriladi.
const cache = new Map<string, { at: number; value: unknown }>()
const inflight = new Map<string, Promise<unknown>>()
export function peekCache<T>(key: string): T | undefined {
  return cache.get(key)?.value as T | undefined
}
function cached<T>(key: string, maxAgeMs: number, load: () => Promise<T>, force = false): Promise<T> {
  const hit = cache.get(key)
  if (!force && hit && Date.now() - hit.at < maxAgeMs) return Promise.resolve(hit.value as T)
  const running = inflight.get(key)
  if (running) return running as Promise<T>
  const p = load()
    .then((value) => { cache.set(key, { at: Date.now(), value }); return value })
    .finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}
export function invalidateMt5Cache() { cache.clear() }

export function listMt5Accounts(force = false): Promise<{ accounts: Mt5Account[]; agentConfigured: boolean }> {
  return cached('mt5:accounts', 3000, fetchMt5Accounts, force)
}
async function fetchMt5Accounts(): Promise<{ accounts: Mt5Account[]; agentConfigured: boolean }> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts`, { headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Hisoblar olinmadi')
  return { accounts: data.accounts ?? [], agentConfigured: Boolean(data.agentConfigured) }
}

export async function linkMt5Account(input: { login: string; server: string; password: string; role: 'trader' | 'copier'; accountType: 'demo' | 'live' | 'prop'; confirmLive?: boolean }): Promise<Mt5Account> {
  invalidateMt5Cache()
  const response = await fetch(`${API_BASE}/api/mt5/accounts`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Hisob ulanmadi')
  return data.account as Mt5Account
}

export async function setMt5AccountSettings(
  id: string,
  settings: { lotMode: 'proportional' | 'fixed' | 'percent'; lotValue: number; maxLot: number; followTraderIds?: string[] },
): Promise<void> {
  invalidateMt5Cache()
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(settings),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Sozlama saqlanmadi')
}

export async function unlinkMt5Account(id: string): Promise<void> {
  invalidateMt5Cache()
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Hisob o‘chirilmadi')
}

export interface Mt5Command {
  id: string
  accountId: string
  type: string
  status: string
  resultMessage: string | null
  createdAt: string
  updatedAt: string
}

export async function sendMt5Command(accountId: string, type: 'close_all' | 'breakeven'): Promise<string> {
  invalidateMt5Cache()
  const response = await fetch(`${API_BASE}/api/mt5/commands`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ accountId, type }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Buyruq yuborilmadi')
  return data.command.id as string
}

export async function getMt5Command(id: string): Promise<Mt5Command> {
  const response = await fetch(`${API_BASE}/api/mt5/commands/${encodeURIComponent(id)}`, { headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Buyruq holati olinmadi')
  return data.command as Mt5Command
}

export interface Mt5ChartData {
  accountId: string
  role: string
  position: Mt5Position
  candles: number[][]
  updatedAt: string | null
}

export async function setMt5AccountPaused(id: string, paused: boolean): Promise<void> {
  invalidateMt5Cache()
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ paused }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Pauza o‘zgartirilmadi')
}

export async function getPositionChart(accountId: string, ticket: number): Promise<Mt5ChartData> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(accountId)}/positions/${ticket}/chart`, { headers: authHeaders() })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    const error = new Error(data.error ?? 'Grafik olinmadi') as Error & { closed?: boolean }
    error.closed = Boolean(data.closed)
    throw error
  }
  return data as Mt5ChartData
}

export interface PublicTrader {
  id: string
  loginMasked: string
  server: string
  accountType: 'demo' | 'live' | 'prop'
  balance: number | null
  currency: string | null
  status: string
  ownerName: string | null
  own: boolean
}

export async function listPublicTraders(): Promise<PublicTrader[]> {
  const response = await fetch(`${API_BASE}/api/traders`, { headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Treyderlar olinmadi')
  return (data.traders ?? []) as PublicTrader[]
}

export async function createAgentToken(): Promise<string> {
  const response = await fetch(`${API_BASE}/api/agent/token`, { method: 'POST', headers: authHeaders(), body: '{}' })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Token yaratilmadi')
  return data.token as string
}

export async function getAgentTokenInfo(): Promise<{ hasToken: boolean; createdAt: string | null }> {
  const response = await fetch(`${API_BASE}/api/agent/token`, { headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Token holati olinmadi')
  return { hasToken: Boolean(data.hasToken), createdAt: data.createdAt ?? null }
}

export async function deleteAgentToken(): Promise<void> {
  const response = await fetch(`${API_BASE}/api/agent/token`, { method: 'DELETE', headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Token bekor qilinmadi')
}

export interface Mt5ClosedTrade {
  ticket: number
  accountId: string | null
  symbol: string
  type: number
  volume: number
  entry: number
  sl: number
  tp: number
  isCopy: boolean
  openedAt: number | null
  closePrice: number | null
  closeTime: number | null
  reason: string
  profit: number
}

export const historyCacheKey = (accountId?: string, limit = 200) => `mt5:history:${accountId ?? ''}:${limit}`
export function getMt5History(accountId?: string, limit = 200): Promise<Mt5ClosedTrade[]> {
  return cached(historyCacheKey(accountId, limit), 3000, () => fetchMt5History(accountId, limit))
}
async function fetchMt5History(accountId?: string, limit = 200): Promise<Mt5ClosedTrade[]> {
  const qs = new URLSearchParams()
  if (accountId) qs.set('accountId', accountId)
  qs.set('limit', String(limit))
  const response = await fetch(`${API_BASE}/api/mt5/history?${qs.toString()}`, { headers: authHeaders() })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Tarix olinmadi')
  return (data.trades ?? []) as Mt5ClosedTrade[]
}

export async function setMt5AccountRole(id: string, role: 'trader' | 'copier'): Promise<void> {
  invalidateMt5Cache()
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ role }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Rol o‘zgartirilmadi')
}
