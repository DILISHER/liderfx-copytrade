import { Icon } from './Icons'

export function TopBar({ title, subtitle, unread, onMenu, onBell }: {
  title: string
  subtitle?: string
  unread: number
  tradingMode: 'demo' | 'live'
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
      <button type="button" className="icon-btn" onClick={onBell} aria-label={unread ? `${unread} ta o‘qilmagan bildirishnoma` : 'Bildirishnomalar'}>
        <Icon name="bell" size={19} />
        {unread > 0 && <i className="dot-badge" />}
      </button>
    </header>
  )
}
