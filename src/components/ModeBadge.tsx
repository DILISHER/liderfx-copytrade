import { useEffect, useState } from 'react'
import { getBackendSession, listMt5Accounts, peekMt5Accounts, type Mt5Account } from '../backend'

export type Mode = 'demo' | 'real'

// Brokerdan aniqlangan rejim ustun; agent hali yubormagan bo'lsa server nomidan olinadi.
function accountMode(a: Mt5Account): Mode | null {
  if (a.tradeMode) return a.tradeMode === 'live' ? 'real' : 'demo'
  if (/demo|trial/i.test(a.server)) return 'demo'
  if (/real|live/i.test(a.server)) return 'real'
  return null
}

// Ulangan hisoblardan bittasi ham real bo'lsa REAL ko'rsatiladi.
export function useAccountMode(refreshKey: string): Mode | null {
  const [mode, setMode] = useState<Mode | null>(() => {
    const modes = (peekMt5Accounts() ?? []).map(accountMode)
    return modes.includes('real') ? 'real' : modes.includes('demo') ? 'demo' : null
  })
  useEffect(() => {
    let cancelled = false
    let timer = 0
    const load = () => {
      // Sessiya Telegram kirishidan keyin paydo bo'ladi — tayyor bo'lguncha tez-tez tekshiramiz.
      if (!getBackendSession()) { timer = window.setTimeout(load, 1000); return }
      listMt5Accounts().then(({ accounts }) => {
        if (cancelled) return
        const modes = accounts.map(accountMode)
        setMode(modes.includes('real') ? 'real' : modes.includes('demo') ? 'demo' : null)
      }).catch(() => {}).finally(() => { if (!cancelled) timer = window.setTimeout(load, 15000) })
    }
    load()
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [refreshKey])
  return mode
}

export function ModeBadge({ mode }: { mode: Mode | null }) {
  return mode ? <span className={`mode-badge ${mode}`}>{mode === 'real' ? 'REAL' : 'DEMO'}</span> : null
}
