import { Icon } from './Icons'
import type { Tab } from '../types'

type NavItem = { id: Tab; icon: 'grid' | 'wallet' | 'users' | 'copy' | 'layers' | 'menu'; label: string }

// Pastki menyu: 5 ta asosiy bo'lim. Qolgan bo'limlar Menyu sahifasida.
const items: NavItem[] = [
  { id: 'dashboard', icon: 'grid', label: 'Dashboard' },
  { id: 'portfolio', icon: 'copy', label: 'Copy Trading' },
  { id: 'market', icon: 'users', label: 'My Traders' },
  { id: 'results', icon: 'layers', label: 'Positions' },
  { id: 'menu', icon: 'menu', label: 'Menyu' },
]

export function BottomNav({ active, onChange, unread = 0 }: {
  active: Tab
  onChange: (t: Tab) => void
  unread?: number
}) {
  return (
    <nav className="bottom-nav" aria-label="Asosiy navigatsiya">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`nav-item ${active === it.id ? 'active' : ''}`}
          onClick={() => onChange(it.id)}
          aria-current={active === it.id ? 'page' : undefined}
        >
          <span className="nav-icon-wrap">
            <Icon name={it.icon} size={21} />
            {it.id === 'menu' && unread > 0 && <i className="nav-badge">{unread > 9 ? '9+' : unread}</i>}
          </span>
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  )
}
