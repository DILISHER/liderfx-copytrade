import { Icon } from './Icons'
import { useT, type StringKey } from '../i18n'
import type { Tab } from '../types'

const items: { id: Tab; icon: 'market' | 'trophy' | 'bell' | 'user' | 'menu'; label: StringKey }[] = [
  { id: 'market', icon: 'market', label: 'market' },
  { id: 'leaderboard', icon: 'trophy', label: 'leaderboard' },
  { id: 'notifications', icon: 'bell', label: 'notificationsTitle' },
  { id: 'profile', icon: 'user', label: 'profile' },
  { id: 'menu', icon: 'menu', label: 'menu' },
]

export function BottomNav({ active, onChange, unread = 0 }: { active: Tab; onChange: (t: Tab) => void; unread?: number }) {
  const tr = useT()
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
          <span>{tr(it.label)}</span>
        </button>
      ))}
    </nav>
  )
}
