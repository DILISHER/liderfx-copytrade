import { Icon } from './Icons'
import { money } from '../utils/format'
import type { Tab } from '../types'

interface Props {
  user?: { first_name: string; last_name?: string; username?: string; photo_url?: string } | null
  isTelegram: boolean
  balance: number
  copies: number
  tradingMode: 'demo' | 'live'
  onNavigate: (t: Tab) => void
  onLinkAccount: () => void
}

type IconName = Parameters<typeof Icon>[0]['name']
type Row = { icon: IconName; label: string; hint?: string; go: () => void }

export function Profile({ user, isTelegram, balance, copies, tradingMode, onNavigate, onLinkAccount }: Props) {
  const name = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Mehmon'
  const sub = user?.username ? `@${user.username}` : isTelegram ? 'Telegram foydalanuvchisi' : 'Brauzer rejimi — Telegram ichida oching'

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: 'Hisob',
      rows: [
        { icon: 'wallet', label: 'Hamyon', hint: 'Broker balansi', go: () => onNavigate('wallet') },
        { icon: 'layers', label: 'MT5 hisoblar', go: () => onNavigate('accounts') },
        { icon: 'plus', label: 'MT5 hisob ulash', go: onLinkAccount },
        { icon: 'history', label: 'Savdo tarixi', go: () => onNavigate('results') },
      ],
    },
    {
      title: 'Tahlil',
      rows: [
        { icon: 'chart', label: 'Statistika', go: () => onNavigate('analytics') },
        { icon: 'copy', label: 'Jurnal', go: () => onNavigate('journal') },
        { icon: 'grid', label: 'Kalendar', go: () => onNavigate('calendar') },
      ],
    },
    {
      title: 'Sozlamalar',
      rows: [
        { icon: 'bell', label: 'Bildirishnomalar', go: () => onNavigate('notifications') },
        { icon: 'shield', label: 'Xavfsizlik, til va mavzu', go: () => onNavigate('menu') },
        { icon: 'check', label: 'Ro‘yxatdan o‘tish', go: () => onNavigate('register') },
        { icon: 'support', label: 'Yordam', hint: '@LiderFX_bot', go: () => onNavigate('support') },
      ],
    },
  ]

  return (
    <div className="screen">
      <section className="panel">
        <div className="pf-head">
          {user?.photo_url
            ? <img className="pf-avatar" src={user.photo_url} alt="" />
            : <div className="pf-avatar">{name.slice(0, 1).toUpperCase()}</div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="pf-name">{name}</div>
            <div className="pf-sub">{sub}</div>
          </div>
          <span className={`badge ${tradingMode === 'live' ? 'live' : ''}`}>{tradingMode === 'live' ? 'Real' : 'Demo'}</span>
        </div>
        <div className="pf-stats">
          <div><small>Demo balans</small><b>${money(balance, 0)}</b></div>
          <div><small>Faol kopiya</small><b>{copies}</b></div>
          <div><small>Rejim</small><b>{tradingMode === 'live' ? 'Real' : 'Demo'}</b></div>
        </div>
      </section>

      {sections.map((s) => (
        <section className="panel" key={s.title} style={{ padding: '6px 6px' }}>
          <div className="drawer-group" style={{ paddingTop: 8 }}>{s.title}</div>
          {s.rows.map((r) => (
            <button type="button" className="drawer-item" key={r.label} onClick={r.go}>
              <Icon name={r.icon} size={18} />
              <span style={{ flex: 1 }}>{r.label}</span>
              {r.hint && <small className="label-sm">{r.hint}</small>}
              <Icon name="arrow" size={14} />
            </button>
          ))}
        </section>
      ))}

      <div className="note">
        <span>⚠️</span>
        <span>Forex va kopiya-savdo yuqori xavfli. O‘tgan natija kelajakni kafolatlamaydi. Real hisobni faqat kichik lot va aniq roziligingiz bilan ulang.</span>
      </div>

      <div className="version">CopyFX · LiderFX Mini App · v0.2.0</div>
    </div>
  )
}
