import { useState } from 'react'
import { Icon } from './Icons'
import { useT, type StringKey } from '../i18n'
import type { Tab } from '../types'

type NavItem = { id: Tab; icon: 'market' | 'trophy' | 'bell' | 'user' | 'menu'; label: StringKey }

const mainItems: NavItem[] = [
  { id: 'dashboard', icon: 'market', label: 'dashboard' },
  { id: 'portfolio', icon: 'trophy', label: 'portfolio' },
  { id: 'market', icon: 'market', label: 'market' },
  { id: 'results', icon: 'bell', label: 'results' },
  { id: 'menu', icon: 'menu', label: 'menu' },
]

const moreItems: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'analytics', label: 'Analytics', icon: '◈' },
  { id: 'journal', label: 'Journal', icon: '📖' },
  { id: 'calendar', label: 'Calendar', icon: '▦' },
  { id: 'markets', label: 'Watchlist & Markets', icon: '↗' },
  { id: 'accounts', label: 'Accounts', icon: '⚙' },
  { id: 'bots', label: 'My Bots', icon: '🤖' },
  { id: 'terminal', label: 'Trading Terminal', icon: '▤' },
  { id: 'signals', label: 'Signals', icon: '♪' },
  { id: 'groups', label: 'My Groups', icon: '◎' },
  { id: 'subscription', label: 'Subscription', icon: '★' },
  { id: 'billing', label: 'Billing', icon: '▣' },
  { id: 'leaderboard', label: 'Marketplace', icon: '♛' },
  { id: 'profile', label: 'Profile', icon: '◉' },
  { id: 'support', label: 'Support', icon: '✉' },
]

export function BottomNav({ active, onChange, unread = 0, tradingMode, onTradingModeChange, onOpenMenu }: {
  active: Tab
  onChange: (t: Tab) => void
  unread?: number
  tradingMode: 'demo' | 'live'
  onTradingModeChange: (m: 'demo' | 'live') => void
  onOpenMenu: () => void
}) {
  const tr = useT()
  const [moreOpen, setMoreOpen] = useState(false)
  const [confirmLive, setConfirmLive] = useState(false)

  const pickMode = (m: 'demo' | 'live') => {
    if (m === tradingMode) return
    if (m === 'live') { setConfirmLive(true); return }
    onTradingModeChange('demo')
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
            <div className="row" style={{ display: 'flex', gap: 8 }}>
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
                key={item.id}
                type="button"
                className={`nav-more-item ${active === item.id ? 'on' : ''}`}
                onClick={() => { onChange(item.id); setMoreOpen(false) }}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              className="nav-more-item"
              onClick={() => { onOpenMenu(); setMoreOpen(false) }}
            >
              <span aria-hidden="true">⚙</span><span>Settings</span>
            </button>
            <button
              type="button"
              className="nav-more-item danger"
              onClick={() => { onOpenMenu(); setMoreOpen(false) }}
            >
              <span aria-hidden="true">↩</span><span>Logout (Menyu orqali)</span>
            </button>
          </div>
        </div>
      )}

      <nav className="bottom-nav">
        {mainItems.map((it) => (
          <button
            key={it.id}
            className={`nav-item ${active === it.id ? 'active' : ''}`}
            onClick={() => onChange(it.id)}
          >
            <span className="nav-icon-wrap">
              <Icon name={it.icon} size={21} />
              {it.id === 'notifications' && unread > 0 && <i className="nav-badge">{unread > 9 ? '9+' : unread}</i>}
            </span>
            <span>{tr(it.label)}</span>
          </button>
        ))}
        <button
          type="button"
          className={`nav-item ${moreOpen ? 'active' : ''}`}
          aria-pressed={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <span className="nav-icon-wrap"><Icon name="menu" size={21} /></span>
          <span>Yana</span>
        </button>
      </nav>
    </>
  )
}
