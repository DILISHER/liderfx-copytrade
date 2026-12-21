import { useEffect } from 'react'
import { Icon } from './Icons'
import { money } from '../utils/format'
import { normalizeBalance, peekCache, type Mt5Account } from '../backend'
import type { Tab } from '../types'

type IconName = Parameters<typeof Icon>[0]['name']
type Item = { id: Tab | 'mt5'; icon: IconName; label: string; hint?: string }

// Menyu (☰) = asboblar: bozor, savdo tahlili va moliya.
// Shaxsiy narsalar (hisob, xavfsizlik, sozlamalar, yordam) Profil tabida turadi.
const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Bozor',
    items: [
      { id: 'markets', icon: 'chart', label: 'Kotirovkalar' },
      { id: 'calendar', icon: 'calendar', label: 'Foyda kalendari' },
      { id: 'leaderboard', icon: 'trophy', label: 'Treyderlar reytingi' },
    ],
  },
  {
    title: 'Savdo tahlili',
    items: [
      { id: 'results', icon: 'history', label: 'Pozitsiyalar va tarix' },
      { id: 'analytics', icon: 'trendUp', label: 'Statistika' },
      { id: 'journal', icon: 'copy', label: 'Savdo jurnali' },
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
      { id: 'accounts', icon: 'pie', label: 'Hisoblar balansi' },
      { id: 'results', icon: 'clock', label: 'Tranzaksiyalar' },
    ],
  },
  {
    title: 'Daromad',
    items: [
      { id: 'menu', icon: 'gift', label: 'Referal dastur' },
      { id: 'menu', icon: 'users', label: 'Ijtimoiy tarmoq accountlarim' },
      { id: 'mt5', icon: 'user', label: 'Treyder bo‘lish' },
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
  // Kapital: ulangan MT5 hisoblari (shu rejim) equity yig'indisi; hisob bo'lmasa demo balans.
  const accs = (peekCache<{ accounts: Mt5Account[] }>('mt5:accounts')?.accounts ?? [])
    .filter((a) => (live ? a.accountType !== 'demo' : a.accountType === 'demo'))
  const equity = accs.reduce((s, a) => s + (normalizeBalance(a.equity ?? a.balance, a.currency) || 0), 0)
  const openPnl = accs.reduce((s, a) => s + (normalizeBalance(a.profit ?? 0, a.currency) || 0), 0)
  const capital = accs.length ? equity : live ? null : balance
  const go = (t: Tab | 'mt5') => { if (t === 'mt5') onLinkAccount(); else onNavigate(t); onClose() }

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Asboblar menyusi">
        <div className="lb" style={{ padding: '0 8px' }}>Asboblar</div>

        <button type="button" className="drawer-cap" onClick={() => go('wallet')}>
          <span className="lb">Kapital · {live ? 'Real' : 'Demo'}</span>
          <b>{capital == null ? '—' : `$${money(capital, 2)}`}</b>
          {accs.length > 0
            ? <span className={`pill ${openPnl >= 0 ? 'up' : 'down'}`}><Icon name="trendUp" size={12} />{openPnl >= 0 ? '+' : '−'}${money(Math.abs(openPnl), 2)} ochiq</span>
            : <span className="label-sm">Hamyonni ochish</span>}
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
                <Icon name={it.icon} size={19} />
                <span>{it.label}</span>
                {it.hint && <small className="label-sm">{it.hint}</small>}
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
