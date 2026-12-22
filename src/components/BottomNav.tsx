import { Icon } from './Icons'
import type { Tab } from '../types'

type NavItem = { id: Tab; icon: 'home' | 'users' | 'portfolio' | 'user'; label: string }

// CopyFX: pastda 4 ta asosiy bo'lim. Qolganlari chap menyuda (☰).
export const MAIN_TABS: NavItem[] = [
  { id: 'dashboard', icon: 'home', label: 'Asosiy' },
  { id: 'market', icon: 'users', label: 'Treyderlar' },
  { id: 'portfolio', icon: 'portfolio', label: 'Portfel' },
  { id: 'profile', icon: 'user', label: 'Profil' },
]

export function BottomNav({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Asosiy navigatsiya">
      {MAIN_TABS.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`nav-item ${active === it.id ? 'active' : ''}`}
          onClick={() => onChange(it.id)}
          aria-current={active === it.id ? 'page' : undefined}
        >
          <span className="nav-icon-wrap"><Icon name={it.icon} size={24} /></span>
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  )
}
