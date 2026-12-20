import { useEffect } from 'react'
import { Icon } from './Icons'
import type { Tab } from '../types'

type IconName = Parameters<typeof Icon>[0]['name']
type Item = { id: Tab; icon: IconName; label: string }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Hisob',
    items: [
      { id: 'wallet', icon: 'wallet', label: 'Hamyon (broker balansi)' },
      { id: 'accounts', icon: 'layers', label: 'MT5 hisoblar' },
      { id: 'results', icon: 'history', label: 'Pozitsiyalar va tarix' },
    ],
  },
  {
    title: 'Tahlil',
    items: [
      { id: 'journal', icon: 'copy', label: 'Jurnal' },
      { id: 'analytics', icon: 'chart', label: 'Statistika' },
      { id: 'calendar', icon: 'grid', label: 'Kalendar' },
      { id: 'markets', icon: 'market', label: 'Bozorlar' },
      { id: 'leaderboard', icon: 'trophy', label: 'Reyting' },
    ],
  },
  {
    title: 'Ilova',
    items: [
      { id: 'notifications', icon: 'bell', label: 'Bildirishnomalar' },
      { id: 'menu', icon: 'settings', label: 'Sozlamalar va xavfsizlik' },
      { id: 'register', icon: 'check', label: 'Ro‘yxatdan o‘tish' },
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

  if (!open) return null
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
        <div className="drawer-foot">
          Forex savdosi yuqori xavfli. Kopiya-savdo foyda kafolatlamaydi — faqat yo‘qotishga tayyor summani kiriting.
        </div>
      </aside>
    </>
  )
}
