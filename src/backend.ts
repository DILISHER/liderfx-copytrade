import { recall, remember } from './utils/cache'
// Backend bilan ulanish. VITE_API_BASE bo'sh bo'lsa, so'rovlar shu domenning o'ziga
// (same-origin) ketadi — Mini App backend ichidan tarqatilganda shu rejim ishlaydi.
// initDataUnsafe ishonchsiz; server initData ni HMAC bilan tekshiradi.

export const API_BASE = import.meta.env.VITE_API_BASE ?? ''

let currentSession = ''
export function getBackendSession(): string { return currentSession }

const sessionWaiters = new Set<(session: string) => void>()
export function waitForBackendSession(timeoutMs = 30000): Promise<string> {
  if (currentSession) return Promise.resolve(currentSession)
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

export class DeviceRevokedError extends Error {}

// Shu qurilmaning doimiy belgisi (ulangan qurilmalar ro'yxati uchun).
export const DEVICE_KEY = 'ct_device_v1'
function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch { return '' }
}

export interface Device {
  id: string
  label: string
  createdAt: string
  lastSeen: string
  revoked: boolean
  current: boolean
}

async function call(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${API_BASE}${path}`, { method, headers: authHeaders(), body: body ? JSON.stringify(body) : undefined })
  const data = await response.json()
  if (data.code === 'device_revoked') throw new DeviceRevokedError(data.error)
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'So‘rov bajarilmadi')
  return data
}
export const listDevices = async (): Promise<Device[]> => (await call('/api/devices')).devices ?? []
export const setDeviceAccess = (id: string, allowed: boolean) => call(`/api/devices/${id}`, allowed ? 'POST' : 'DELETE')
export const sendPinCode = () => call('/api/pin/code', 'POST')
export const verifyPinCode = (code: string) => call('/api/pin/verify', 'POST', { code })

export interface TraderStats {
  trades: number; since: number; winRate: number; profitFactor: number | null; returnPct: number; maxDrawdown: number
  worstLoss: number; medianHoldMinutes: number; style: 'scalper' | 'day' | 'swing'; avgRisk: number | null
  maxRisk: number | null; maxOpenRisk: number | null; withSlPct: number; symbols: string[]
  curve?: [number, number][]; months?: [string, number, number?][]
  closes?: { tp: number; sl: number; manual: number; robot: number; stopout: number; known: number } | null
  symbolCounts?: [string, number][]
  recent?: { symbol: string; time: number; pct: number }[]
}
export interface TraderProfile {
  id: string; name: string; server: string; tradeMode: 'demo' | 'live' | null; tradingSince: string | null
  socials: { telegram?: string; instagram?: string; youtube?: string }
  about?: { tradingSince: string; propCompanies: string; results: string; risk: string; signalType: string } | null
  score?: number
  price?: number; locked?: boolean; own?: boolean; paidUntil?: number | null
  fee?: number | null
  positions?: { symbol: string; side: 'BUY' | 'SELL'; entry: number }[]
  stats: TraderStats | null; statsUpdatedAt: string | null
  copiers?: { total: number; profitable: number; days: number }
  proofs: { firm: string; phase: string; accountSize: number | null; payout: number | null }[]
}
export const setTraderPrice = (id: string, price: number) => call(`/api/traders/${id}/price`, 'PUT', { price })
export interface Channel { chatId: string; title: string; enabled: boolean }
export const listChannels = async (): Promise<Channel[]> => (await call('/api/channels')).channels ?? []
export const addChannel = (channel: string) => call('/api/channels', 'POST', { channel })
export const setChannelEnabled = (chatId: string, enabled: boolean) => call(`/api/channels/${chatId}`, 'PUT', { enabled })
export const removeChannel = (chatId: string) => call(`/api/channels/${chatId}`, 'DELETE')
export interface PropProof { id: string; firm: string; phase: string; payout: number | null; status: 'pending' | 'approved' | 'rejected' }
export const getTraderProfile = async (id: string): Promise<TraderProfile> => {
  const profile = (await call(`/api/traders/${id}/profile`)).profile as TraderProfile
  remember(`profile:${id}`, profile, { ...profile, positions: [] })
  return profile
}
export const peekTraderProfile = (id: string) => recall<TraderProfile>(`profile:${id}`)
export const listPropProofs = async (): Promise<PropProof[]> => (await call('/api/prop-proofs')).proofs ?? []
export const sendPropProof = (body: unknown) => call('/api/prop-proofs', 'POST', body)

export async function loginWithTelegram(initData: string): Promise<BackendSession> {
  const response = await fetch(`${API_BASE}/api/auth/telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData, deviceId: getDeviceId(), platform: (window.Telegram?.WebApp as { platform?: string } | undefined)?.platform ?? '', tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  })
  const data = await response.json()
  if (data.code === 'device_revoked') throw new DeviceRevokedError(data.error)
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Telegram auth muvaffaqiyatsiz')
  currentSession = data.session
  notifySessionReady()
  return data as BackendSession
}

// Telegram profil rasmi (bir marta olinadi). Rasm yo'q yoki yashirilgan bo'lsa null.
let myPhoto: Promise<string | null> | null = null
export function getMyPhoto(): Promise<string | null> {
  myPhoto ??= fetch(`${API_BASE}/api/me/photo`, { headers: { Authorization: `Bearer ${currentSession}` } })
    .then(async (r) => (r.ok && r.headers.get('content-type')?.startsWith('image/') ? URL.createObjectURL(await r.blob()) : null))
    .catch(() => { myPhoto = null; return null })
  return myPhoto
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
  time?: number
  contract?: number
  manualSl?: boolean
  manualTp?: boolean
  late?: number
  detached?: boolean
  traderClosed?: boolean
}

// MT5 grafik ko'rinishi: fon, sham chetlari va tanasi.
export interface ChartTheme { bg: string; up: string; down: string; upBody: string; downBody: string }

export interface Mt5Account {
  chartTheme?: ChartTheme | null
  id: string
  role: 'trader' | 'copier'
  login: string
  loginMasked: string
  server: string
  accountType: 'demo' | 'live' | 'prop'
  tradeMode?: 'demo' | 'live' | null
  status: 'pending' | 'deployed' | 'error' | 'stopped'
  statusMessage: string | null
  lotMode: 'proportional' | 'fixed' | 'percent' | 'step'
  lotValue: number
  maxLot: number
  balance: number | null
  currency: string | null
  followTraderIds?: string[]
  followWeights?: Record<string, number>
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

export const forgetMt5Password = (login: string, server: string) => call('/api/mt5/saved/forget', 'POST', { login, server })

export async function listMt5Accounts(): Promise<{ accounts: Mt5Account[]; agentConfigured: boolean; savedPasswords: { login: string; server: string }[] }> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts`, { headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Hisoblar olinmadi')
  const result = { accounts: (data.accounts ?? []) as Mt5Account[], agentConfigured: Boolean(data.agentConfigured), savedPasswords: data.savedPasswords ?? [] }
  // Ochiq bitimlar telefonga yozib qo‘yilmaydi: ilova qayta ochilganda eskisi ko‘rinib qolmasin.
  remember('accounts', result.accounts, result.accounts.map((a) => ({ ...a, positions: [] })))
  return result
}
export const peekMt5Accounts = () => recall<Mt5Account[]>('accounts')

export async function linkMt5Account(input: { login: string; server: string; password: string; role: 'trader' | 'copier'; accountType: 'demo' | 'live' | 'prop'; confirmLive?: boolean }): Promise<Mt5Account> {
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
  settings: { lotMode: 'proportional' | 'fixed' | 'percent' | 'step'; lotValue: number; maxLot: number; followTraderIds?: string[]; followWeights?: Record<string, number> },
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(settings),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Sozlama saqlanmadi')
}

export async function unlinkMt5Account(id: string): Promise<void> {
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

export async function sendMt5Command(accountId: string, type: 'close_all' | 'breakeven' | 'close', ticket?: number): Promise<string> {
  const response = await fetch(`${API_BASE}/api/mt5/commands`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ accountId, type, ticket }),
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
  theme?: ChartTheme | null
  currency?: string | null
}

export async function setMt5ChartTheme(id: string, chartTheme: ChartTheme | null): Promise<void> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ chartTheme }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Grafik ko‘rinishi saqlanmadi')
}

export async function setMt5AccountPaused(id: string, paused: boolean): Promise<void> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ paused }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Pauza o‘zgartirilmadi')
}

export type ChartTf = 'M1' | 'M5' | 'M15'
export async function getPositionChart(accountId: string, ticket: number, tf: ChartTf = 'M5'): Promise<Mt5ChartData> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(accountId)}/positions/${ticket}/chart?tf=${tf}`, { headers: authHeaders() })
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
  listed?: boolean
  score?: number
  month?: { month: string; pct: number; trades: number } | null
}

export async function listPublicTraders(): Promise<PublicTrader[]> {
  const response = await fetch(`${API_BASE}/api/traders`, { headers: authHeaders() })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Treyderlar olinmadi')
  const traders = (data.traders ?? []) as PublicTrader[]
  remember('traders', traders)
  return traders
}
export const peekPublicTraders = () => recall<PublicTrader[]>('traders')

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
  ownStops?: boolean
}

export async function getMt5History(accountId?: string, limit = 200): Promise<Mt5ClosedTrade[]> {
  const qs = new URLSearchParams()
  if (accountId) qs.set('accountId', accountId)
  qs.set('limit', String(limit))
  const response = await fetch(`${API_BASE}/api/mt5/history?${qs.toString()}`, { headers: authHeaders() })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Tarix olinmadi')
  const trades = (data.trades ?? []) as Mt5ClosedTrade[]
  if (!accountId) remember('history', trades)
  return trades
}
export const peekMt5History = () => recall<Mt5ClosedTrade[]>('history')

export async function setMt5AccountRole(id: string, role: 'trader' | 'copier'): Promise<void> {
  const response = await fetch(`${API_BASE}/api/mt5/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ role }),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Rol o‘zgartirilmadi')
}
