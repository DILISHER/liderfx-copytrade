import { useHideBalance } from '../hooks/useHideBalance'
import { useEffect, useState } from 'react'
import { getBackendSession, listMt5Accounts, normalizeBalance, peekMt5Accounts, type Mt5Account } from '../backend'
import { money } from '../utils/format'
import { useRegRole } from '../hooks/useRegRole'
import { Icon } from './Icons'
import { ModeBadge, useAccountMode } from './ModeBadge'
import type { Tab } from '../types'

type IconName = Parameters<typeof Icon>[0]['name']
type Item = { id: Tab; icon: IconName; label: string }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Hisob',
    items: [
      { id: 'results', icon: 'history', label: 'Pozitsiyalar va tarix' },
      { id: 'wins', icon: 'star', label: 'Foydali bitimlar' },
    ],
  },
  {
    title: 'Tahlil',
    items: [
      { id: 'journal', icon: 'copy', label: 'Jurnal' },
      { id: 'analytics', icon: 'pie', label: 'Statistika' },
      { id: 'calendar', icon: 'calendar', label: 'Kalendar' },
      { id: 'leaderboard', icon: 'trophy', label: 'Reyting' },
      { id: 'risk', icon: 'chart', label: 'Risk menejment' },
    ],
  },
  {
    title: 'Ilova',
    items: [
      { id: 'guide', icon: 'book', label: 'Qo‘llanma' },
      { id: 'support', icon: 'support', label: 'Yordam' },
    ],
  },
]

export function DrawerMenu({ open, active, userName, onClose, onNavigate }: {
  open: boolean
  active: Tab
  userName: string
  onClose: () => void
  onNavigate: (t: Tab) => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Suzuvchi hisob paneli: ulangan hisoblar umumiy equity/balansi (menyu ochilganda yangilanadi).
  const [accounts, setAccounts] = useState<Mt5Account[] | null>(() => peekMt5Accounts() ?? null)
  useEffect(() => {
    if (!open || !getBackendSession()) return
    let cancelled = false
    listMt5Accounts().then((r) => { if (!cancelled) setAccounts(r.accounts) }).catch(() => {})
    return () => { cancelled = true }
  }, [open])

  const mode = useAccountMode(String(open))
  const [hidden, toggleHidden] = useHideBalance()
  const registeredTrader = useRegRole(open) === 'trader'

  if (!open) return null
  // Treyderda hamma hisoblari; boshqalarda follower hisoblar (bo'lmasa borlari).
  const followers = (accounts ?? []).filter((a) => a.role === 'copier')
  const shown = registeredTrader || followers.length === 0 ? accounts ?? [] : followers
  const sum = (pick: (a: Mt5Account) => number | null | undefined) =>
    shown.reduce((t, a) => { const v = normalizeBalance(pick(a) ?? null, a.currency); return Number.isFinite(v) ? t + v : t }, 0)
  const equity = sum((a) => a.equity ?? a.balance)
  const balance = sum((a) => a.balance)
  const profit = sum((a) => a.profit ?? 0)
  const usd = (v: number) => (hidden ? '••••' : `$${money(v, 2)}`)
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Menyu">
        <div className="drawer-head">
          <div className="pf-avatar" style={{ width: 40, height: 40, fontSize: 16 }}>{userName.slice(0, 1).toUpperCase()}</div>
          <div>
            <strong>{userName}</strong>
            <small>CopyFX · LiderFX</small>
          </div>
          <ModeBadge mode={mode} />
        </div>
        <div className="drawer-balance-wrap">
        <button type="button" className="drawer-balance" onClick={() => { onNavigate('portfolio'); onClose() }}>
          <span className="label-sm">Hisob holati</span>
          {accounts === null && getBackendSession()
            ? <strong>…</strong>
            : shown.length === 0
              ? <strong style={{ fontSize: 14 }}>Hisob ulanmagan</strong>
              : (
                <>
                  <strong>{usd(equity)}</strong>
                  <span className="drawer-balance-row">
                    <small>Balans {usd(balance)}</small>
                    <small className={profit >= 0 ? 'up' : 'down'}>{profit >= 0 ? '+' : '−'}{usd(Math.abs(profit))}</small>
                  </span>
                </>
              )}
          <Icon name="arrow" size={14} />
        </button>
        <button type="button" className="eye-btn" aria-pressed={hidden} aria-label={hidden ? 'Balansni ko‘rsatish' : 'Balansni yashirish'} onClick={toggleHidden}><Icon name={hidden ? 'eyeOff' : 'eye'} size={17} /></button>
        </div>
        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="drawer-group">{g.title}</div>
            {g.items.map((it) => (
              <button
                key={it.id}
                type="button"
                className={`drawer-item ${active === it.id ? 'on' : ''}`}
                onClick={() => { onNavigate(it.id); onClose() }}
              >
                <Icon name={it.icon} size={18} />
                <span>{it.label}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>
    </>
  )
}
