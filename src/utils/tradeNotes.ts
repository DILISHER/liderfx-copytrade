import { useCallback, useEffect, useRef, useState } from 'react'
import { backendGetState, backendPutState, getBackendSession, waitForBackendSession } from '../backend'

// Bitimlarga izohlar (Jurnal). Kalit: `${accountId}:${ticket}`. Treyder ham, follower ham o'z hisobi
// bitimiga izoh yozadi, shuning uchun izoh bitim tegishli hisobga bog'lanadi.
// Saqlash: avval qurilmada (localStorage), keyin serverga (agar server shu kalitni qabul qilsa).

export const NOTES_KEY = 'ct_trade_notes_v1'
export const NOTE_MAX = 1000

export interface TradeNote { text: string; ts: number }
export type NotesMap = Record<string, TradeNote>

export const noteKey = (accountId: string | null | undefined, ticket: number) => `${accountId ?? 'x'}:${ticket}`

function readLocal(): NotesMap {
  try {
    const raw = localStorage.getItem(NOTES_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as NotesMap) : {}
  } catch { return {} }
}

function merge(a: NotesMap, b: NotesMap): NotesMap {
  const out: NotesMap = { ...a }
  for (const [k, v] of Object.entries(b)) {
    if (!v || typeof v.text !== 'string') continue
    if (!out[k] || (Number(v.ts) || 0) > (out[k].ts || 0)) out[k] = { text: v.text.slice(0, NOTE_MAX), ts: Number(v.ts) || 0 }
  }
  return out
}

export function useTradeNotes() {
  const [notes, setNotes] = useState<NotesMap>(() => readLocal())
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef(notes)
  latest.current = notes

  // Serverdagi izohlarni qo'shib olamiz (bo'lsa). Xato bo'lsa, qurilmadagilar bilan davom etamiz.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      const session = getBackendSession()
      if (!session || cancelled) return
      try {
        const remote = await backendGetState(session, NOTES_KEY)
        if (cancelled || !remote || typeof remote !== 'object') return
        setNotes((prev) => {
          const merged = merge(prev, remote as NotesMap)
          localStorage.setItem(NOTES_KEY, JSON.stringify(merged))
          return merged
        })
      } catch { /* server bu kalitni hali qabul qilmasligi mumkin */ }
    })()
    return () => { cancelled = true }
  }, [])

  const save = useCallback((key: string, text: string) => {
    const clean = text.trim().slice(0, NOTE_MAX)
    setNotes((prev) => {
      const next = { ...prev }
      if (clean) next[key] = { text: clean, ts: Date.now() }
      else delete next[key]
      try { localStorage.setItem(NOTES_KEY, JSON.stringify(next)) } catch { /* xotira to'la */ }
      return next
    })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const session = getBackendSession()
      if (session) void backendPutState(session, NOTES_KEY, latest.current).catch(() => {})
    }, 800)
  }, [])

  return { notes, save }
}
