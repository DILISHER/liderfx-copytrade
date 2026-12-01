import { Icon } from './Icons'
import { useT } from '../i18n'
import type { AppNotification, NotificationSettings } from '../types'

interface Props {
  notifications: AppNotification[]
  settings: NotificationSettings
  onToggle: (key: keyof NotificationSettings) => void
  onMarkAll: () => void
  onTest: () => void
}

const icons = { trade: '📊', copy: '🔔', risk: '⚠️', system: 'ℹ️' } as const

export function Notifications({ notifications, settings, onToggle, onMarkAll, onTest }: Props) {
  const tr = useT()
  const unread = notifications.filter((n) => !n.read).length
  const rows: { key: keyof NotificationSettings; label: string; desc: string }[] = [
    { key: 'trades', label: 'Savdo xabarlari', desc: 'Kopiya qilingan treyder savdo ochganda' },
    { key: 'copy', label: 'Kopiya holati', desc: 'Boshlash va to‘xtatish haqida' },
    { key: 'risk', label: 'Xavf ogohlantirishi', desc: 'Keskin pasayish yoki xavf oshganda' },
    { key: 'digest', label: 'Kunlik hisobot', desc: 'Har kuni ertalab portfel bo‘yicha' },
  ]

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1>{tr('notificationsTitle')}</h1>
          <p>{unread ? `${unread} ta o'qilmagan xabar` : 'Hammasi o‘qilgan'}</p>
        </div>
        {unread > 0 && <button className="mark-all" onClick={onMarkAll}>{tr('markAll')}</button>}
      </header>

      <div className="section">
        <h3>Xabar turlari</h3>
        <div className="settings-box">
          {rows.map((r) => (
            <label className="setting-row" key={r.key}>
              <span className="setting-icon"><Icon name={r.key === 'risk' ? 'shield' : r.key === 'trades' ? 'chart' : 'bell'} size={17} /></span>
              <span className="setting-text"><strong>{r.label}</strong><small>{r.desc}</small></span>
              <input
                type="checkbox"
                className="oc-switch"
                checked={settings[r.key]}
                onChange={() => onToggle(r.key)}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="section-title-row">
        <h3>Xabarlar oqimi</h3>
        <button className="test-btn" onClick={onTest}><Icon name="send" size={13} /> {tr('test')}</button>
      </div>

      <div className="notif-list">
        {notifications.length === 0 && <div className="empty">Hali xabar yo'q. Kopiyalashni boshlang yoki Test tugmasini bosing.</div>}
        {notifications.map((n) => (
          <div className={`notif-row ${n.read ? '' : 'unread'}`} key={n.id}>
            <span className="notif-emoji">{icons[n.type]}</span>
            <div className="notif-body">
              <strong>{n.title}</strong>
              <p>{n.body}</p>
              <small>{n.time}</small>
            </div>
            {!n.read && <i className="unread-dot" />}
          </div>
        ))}
      </div>

      <div className="notif-note">
        <Icon name="bell" size={15} />
        <span>Demo rejimida xabarlar ilova ichida ko'rsatiladi. Telegram bot orqali yuborish uchun server qismi kerak (README ga qarang).</span>
      </div>
    </div>
  )
}
