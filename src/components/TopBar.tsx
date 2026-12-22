import { Icon } from './Icons'
import { NOTIFICATIONS } from '../features'
import { ModeBadge, type Mode } from './ModeBadge'

export function TopBar({ title, subtitle, unread, showBell, mode, dark, onToggleTheme, onMenu, onBell }: {
  title: string
  subtitle?: string
  unread: number
  showBell: boolean
  mode: Mode | null
  dark: boolean
  onToggleTheme: () => void
  onMenu: () => void
  onBell: () => void
}) {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn" onClick={onMenu} aria-label="Menyuni ochish">
        <Icon name="menu" size={19} />
      </button>
      <div className="topbar-title">
        {title}
        {subtitle && <small>{subtitle}</small>}
      </div>
      <ModeBadge mode={mode} />
      {NOTIFICATIONS && showBell && (
        <button type="button" className="icon-btn" onClick={onBell} aria-label={unread ? `${unread} ta o‘qilmagan bildirishnoma` : 'Bildirishnomalar'}>
          <Icon name="bell" size={19} />
          {unread > 0 && <i className="dot-badge" />}
        </button>
      )}
      <button type="button" className="icon-btn" onClick={onToggleTheme} aria-label={dark ? 'Kunduzgi rejimga o‘tish' : 'Tungi rejimga o‘tish'}>
        <Icon name={dark ? 'moon' : 'sun'} size={19} />
      </button>
    </header>
  )
}
