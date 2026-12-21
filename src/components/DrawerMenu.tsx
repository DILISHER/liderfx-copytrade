import { useEffect } from 'react'
import { Icon } from './Icons'
import { money } from '../utils/format'
import type { Tab } from '../types'

type IconName = Parameters<typeof Icon>[0]['name']
type Item = { id: Tab | 'mt5'; icon: IconName; label: string; hint?: string }

// Menyu (☰) = asboblar: bozor, savdo tahlili va moliya.
// Shaxsiy narsalar (hisob, xavfsizlik, sozlamalar, yordam) Profil tabida turadi.
const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Bozor',
    items: [
      { id: 'markets', icon: 'market', label: 'Kotirovkalar' },
      { id: 'leaderboard', icon: 'trophy', label: 'Treyderlar reytingi' },
    ],
  },
  {
    title: 'Savdo tahlili',
    items: [
      { id: 'results', icon: 'history', label: 'Pozitsiyalar va tarix' },
      { id: 'analytics', icon: 'chart', label: 'Statistika' },
      { id: 'journal', icon: 'copy', label: 'Savdo jurnali' },
      { id: 'calendar', icon: 'grid', label: 'Foyda kalendari' },
    ],
  },
  {
    title: 'Nusxalash (MT5)',
    items: [
      { id: 'mt5', icon: 'layers', label: 'Hisoblar: Treyder / Follower' },
      { id: 'mt5', icon: 'shield', label: 'Nusxa hajmi va risk', hint: 'Qaysi treyder' },
    ],
  },
  {
    title: 'Moliya',
    items: [
      { id: 'wallet', icon: 'wallet', label: 'Hamyon', hint: 'Broker balansi' },
      { id: 'accounts', icon: 'chart', label: 'Hisoblar balansi' },
    ],
  },
]

export function DrawerMenu({ open, active, balance, tradingMode, onClose, onNavigate, onLinkAccount }: {
  open: boolean
  active: Tab
  balance: number
  tradingMode: 'demo' | 'live'
  onClose: () => void
  onNavigate: (t: Tab) => void
  onLinkAccount: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const live = tradingMode === 'live'
  const go = (t: Tab | 'mt5') => { if (t === 'mt5') onLinkAccount(); else onNavigate(t); onClose() }

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Asboblar menyusi">
        <div className="drawer-title">Asboblar</div>

        <button type="button" className="drawer-cap" onClick={() => go('wallet')}>
          <span className="drawer-cap-top">
            <small>{live ? 'Real hisob' : 'Demo balans'}</small>
            <span className={`badge ${live ? 'live' : ''}`}>{live ? 'Real' : 'Demo'}</span>
          </span>
          <b>{live ? 'Broker balansi' : `$${money(balance, 2)}`}</b>
          <span className="drawer-cap-link">Hamyonni ochish <Icon name="arrow" size={13} /></span>
        </button>

        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="drawer-group">{g.title}</div>
            {g.items.map((it) => (
              <button
                key={it.label}
                type="button"
                className={`drawer-item ${active === it.id ? 'on' : ''}`}
                onClick={() => go(it.id)}
              >
                <Icon name={it.icon} size={18} />
                <span>{it.label}</span>
                {it.hint && <small className="label-sm">{it.hint}</small>}
              </button>
            ))}
          </div>
        ))}

        <button type="button" className="btn-primary drawer-cta" onClick={() => { onLinkAccount(); onClose() }}>
          <Icon name="plus" size={16} /> MT5 hisob ulash
        </button>

        <div className="drawer-foot">
          Forex savdosi yuqori xavfli. Kopiya-savdo foyda kafolatlamaydi — faqat yo‘qotishga tayyor summani kiriting.
        </div>
      </aside>
    </>
  )
}
