import { Icon } from './Icons'
import type { Tab } from '../types'

const items: { id: Tab; icon: 'market' | 'portfolio' | 'trophy' | 'bell' | 'user' | 'settings'; label: string }[] = [
  { id: 'market', icon: 'market', label: 'Bozor' },
  { id: 'portfolio', icon: 'portfolio', label: 'Portfel' },
  { id: 'leaderboard', icon: 'trophy', label: 'Reyting' },
  { id: 'notifications', icon: 'bell', label: 'Xabarlar' },
  { id: 'profile', icon: 'user', label: 'Profil' },
  { id: 'menu', icon: 'settings', label: 'Menyu' },
]

export function BottomNav({ active, onChange, unread = 0 }: { active: Tab; onChange: (t: Tab) => void; unread?: number }) {
  return (
    <nav className="bottom-nav">
      {items.map((it) => (
        <button
          key={it.id}
          className={`nav-item ${active === it.id ? 'active' : ''}`}
          onClick={() => onChange(it.id)}
        >
          <span className="nav-icon-wrap">
            <Icon name={it.icon} size={21} />
            {it.id === 'notifications' && unread > 0 && <i className="nav-badge">{unread > 9 ? '9+' : unread}</i>}
          </span>
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  )
}
