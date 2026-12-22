import { useEffect, useState } from 'react'
import { API_BASE, getBackendSession, waitForBackendSession } from '../backend'

export const CHAT_MAX = 500

export interface ChatMessage {
  id: string
  name: string
  role: 'trader' | 'follower'
  mine: boolean
  canDelete: boolean
  text: string
  createdAt: number
}

export async function chatRequest(path: string, init?: RequestInit) {
  if (!getBackendSession()) await waitForBackendSession(8000)
  const session = getBackendSession()
  if (!session) throw new Error('Telegram Mini App ichida oching')
  const response = await fetch(`${API_BASE}/api/trade-chat${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session}` },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(data.error ?? 'Chat ochilmadi')
  return data as { messages?: ChatMessage[]; counts?: Record<string, number> }
}

export function useChatCounts() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  useEffect(() => {
    let cancelled = false
    chatRequest('/counts').then((d) => { if (!cancelled) setCounts(d.counts ?? {}) }).catch(() => {})
    return () => { cancelled = true }
  }, [])
  return counts
}
