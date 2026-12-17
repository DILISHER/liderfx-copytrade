import { useState } from 'react'
import { Icon } from './Icons'
import type { Tab } from '../types'

type NavMain = { id: Tab; icon: 'grid' | 'wallet' | 'users' | 'copy' | 'layers'; label: string }
type NavMore = { id: Tab | 'settings'; icon: 'history' | 'chart' | 'bell' | 'settings' | 'support' | 'users' | 'layers'; label: string }

const mainItems: NavMain[] = [
  { id: 'dashboard', icon: 'grid', label: 'Dashboard' },
  { id: 'accounts', icon: 'wallet', label: 'MT5 Accounts' },
  { id: 'market', icon: 'users', label: 'My Traders' },
  { id: 'portfolio', icon: 'copy', label: 'Copy Trading' },
  { id: 'results', icon: 'layers', label: 'Positions' },
]

const moreItems: NavMore[] = [
  { id: 'results', icon: 'history', label: 'Trading History' },
  { id: 'analytics', icon: 'chart', label: 'Statistics' },
  { id: 'subscription', icon: 'bell', label: 'Subscriptions' },
  { id: 'settings', icon: 'settings', label: 'Settings' },
  { id: 'support', icon: 'support', label: 'Support' },
  { id: 'journal', icon: 'history', label: 'Journal' },
  { id: 'calendar', icon: 'layers', label: 'Calendar' },
  { id: 'markets', icon: 'chart', label: 'Watchlist & Markets' },
]

export function BottomNav({ active, onChange, unread = 0, tradingMode, onTradingModeChange, onOpenMenu }: {
  active: Tab
  onChange: (t: Tab) => void
  unread?: number
  tradingMode: 'demo' | 'live'
  onTradingModeChange: (m: 'demo' | 'live') => void
  onOpenMenu: () => void
}) {
  const [moreOpen, setMoreOpen] = useState(false)
  const [confirmLive, setConfirmLive] = useState(false)

  const pickMode = (m: 'demo' | 'live') => {
    if (m === tradingMode) return
    if (m === 'live') { setConfirmLive(true); return }
    onTradingModeChange('demo')
  }

  const go = (target: Tab | 'settings') => {
    setMoreOpen(false)
    if (target === 'settings') onOpenMenu()
    else onChange(target)
  }

  return (
    <>
      <div className="mode-switch" role="tablist" aria-label="Trading mode">
        <button
          type="button"
          className={tradingMode === 'demo' ? 'active' : ''}
          aria-pressed={tradingMode === 'demo'}
          onClick={() => pickMode('demo')}
        >
          Demo
        </button>
        <button
          type="button"
          className={tradingMode === 'live' ? 'active live' : ''}
          aria-pressed={tradingMode === 'live'}
          onClick={() => pickMode('live')}
        >
          Live
        </button>
      </div>

      {confirmLive && (
        <div className="modal-backdrop" onClick={() => setConfirmLive(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>⚠️ Live rejimga o‘tish</h3>
            <p className="modal-sub">Live hisoblar haqiqiy pul bilan savdo qiladi. Demo hisoblar bu rejimda ko‘rinmaydi. Davom etasizmi?</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => { onTradingModeChange('live'); setConfirmLive(false) }}>Ha, Live</button>
              <button type="button" className="btn-outline" style={{ flex: 1 }} onClick={() => setConfirmLive(false)}>Yo‘q, Demo qoladi</button>
            </div>
          </div>
        </div>
      )}

      {moreOpen && (
        <div className="nav-more-sheet">
          <div className="nav-more-head">
            <strong>Barcha bo‘limlar</strong>
            <button type="button" className="link-btn" onClick={() => setMoreOpen(false)}>Yopish</button>
          </div>
          <div className="nav-more-grid">
            {moreItems.map((item) => (
              <button
                key={`${item.id}-${item.label}`}
                type="button"
                className={`nav-more-item ${active === item.id ? 'on' : ''}`}
                onClick={() => go(item.id)}
              >
                <span className="nav-more-icon"><Icon name={item.icon} size={19} /></span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 10 }}>Xabarnomalar: {unread} o‘qilmagan</p>
        </div>
      )}

      <nav className="bottom-nav">
        {mainItems.map((it) => (
          <button
            key={it.id}
            className={`nav-item ${active === it.id ? 'active' : ''}`}
            onClick={() => onChange(it.id)}
            aria-current={active === it.id ? 'page' : undefined}
          >
            <span className="nav-icon-wrap"><Icon name={it.icon} size={21} /></span>
            <span>{it.label}</span>
          </button>
        ))}
        <button
          type="button"
          className={`nav-item ${moreOpen ? 'active' : ''}`}
          aria-pressed={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <span className="nav-icon-wrap"><Icon name="menu" size={21} />{unread > 0 && <i className="nav-badge">{unread > 9 ? '9+' : unread}</i>}</span>
          <span>Yana</span>
        </button>
      </nav>
    </>
  )
}
