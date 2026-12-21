import { Icon } from './Icons'
import { money } from '../utils/format'
import type { Tab } from '../types'

interface Props {
  user?: { first_name: string; last_name?: string; username?: string; photo_url?: string } | null
  isTelegram: boolean
  balance: number
  copies: number
  unread: number
  tradingMode: 'demo' | 'live'
  onNavigate: (t: Tab) => void
  onOpenMt5: () => void
}

type IconName = Parameters<typeof Icon>[0]['name']
type Row = { icon: IconName; label: string; hint?: string; badge?: string; go: () => void }

// Profil = shaxsiy hisob: kimligim, holatim, xavfsizlik va sozlamalar.
// Bozor, tahlil va moliya asboblari chap menyuda (☰) turadi.
export function Profile({ user, isTelegram, balance, copies, unread, tradingMode, onNavigate, onOpenMt5 }: Props) {
  const name = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Mehmon'
  const verified = Boolean(user && isTelegram)
  const handle = user?.username ? `@${user.username}` : verified ? 'Telegram foydalanuvchisi' : 'Brauzer rejimi'
  const live = tradingMode === 'live'

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: 'Mening hisobim',
      rows: [
        { icon: 'copy', label: 'Mening nusxalarim', hint: `${copies} ta`, go: () => onNavigate('portfolio') },
        { icon: 'layers', label: 'MT5 hisoblar va nusxa sozlamalari', go: onOpenMt5 },
        { icon: 'check', label: 'Ro‘yxatdan o‘tish', go: () => onNavigate('register') },
      ],
    },
    {
      title: 'Xavfsizlik va sozlamalar',
      rows: [
        { icon: 'bell', label: 'Bildirishnomalar', badge: unread > 0 ? String(unread) : undefined, go: () => onNavigate('notifications') },
        { icon: 'shield', label: 'Xavfsizlik, til va mavzu', go: () => onNavigate('menu') },
      ],
    },
    {
      title: 'Yordam',
      rows: [
        { icon: 'support', label: 'Yordam markazi', hint: '@LiderFX_bot', go: () => onNavigate('support') },
      ],
    },
  ]

  return (
    <div className="screen">
      <section className="panel pf-card">
        {user?.photo_url
          ? <img className="pf-avatar lg" src={user.photo_url} alt="" />
          : <div className="pf-avatar lg">{name.slice(0, 1).toUpperCase()}</div>}
        <div className="pf-name">{name}</div>
        <div className="pf-sub">
          {handle} · {verified
            ? <span className="pf-ok"><Icon name="check" size={12} /> Tasdiqlangan</span>
            : <span>Telegram ichida oching</span>}
        </div>
        <span className={`badge ${live ? 'live' : ''}`}>{live ? 'Real rejim' : 'Demo rejim'}</span>
      </section>

      <div className="pf-stats">
        <div><small>{live ? 'Rejim' : 'Demo balans'}</small><b>{live ? 'Real' : `$${money(balance, 0)}`}</b></div>
        <div><small>Faol nusxa</small><b>{copies}</b></div>
        <div><small>Xabarlar</small><b>{unread}</b></div>
      </div>

      {sections.map((s) => (
        <section key={s.title}>
          <div className="pf-sec">{s.title}</div>
          <div className="panel pf-list">
            {s.rows.map((r) => (
              <button type="button" className="pf-row" key={r.label} onClick={r.go}>
                <span className="pf-ico"><Icon name={r.icon} size={17} /></span>
                <span className="pf-label">{r.label}</span>
                {r.badge && <span className="pf-badge">{r.badge}</span>}
                {r.hint && <small className="label-sm">{r.hint}</small>}
                <Icon name="arrow" size={14} />
              </button>
            ))}
          </div>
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
