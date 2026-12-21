import { useEffect, useState } from 'react'
import { getBackendSession, listMt5Accounts, waitForBackendSession, type Mt5Account } from '../backend'
import { Icon } from './Icons'
import type { Tab } from '../types'

interface Props {
  user?: { first_name: string; last_name?: string; username?: string; photo_url?: string } | null
  isTelegram: boolean
  onNavigate: (t: Tab) => void
  onLinkAccount: () => void
}

// Profil = shaxsiy ma'lumot (kim, nechta hisob ulangan, xavfsizlik).
// Bo'limlarga o'tish menyuda (DrawerMenu), hisoblar va balans Portfelda.
export function Profile({ user, isTelegram, onNavigate, onLinkAccount }: Props) {
  const name = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Mehmon'
  const sub = user?.username ? `@${user.username}` : isTelegram ? 'Telegram foydalanuvchisi' : 'Brauzer rejimi — Telegram ichida oching'
  const [accounts, setAccounts] = useState<Mt5Account[] | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (cancelled || !getBackendSession()) { if (!cancelled) setAccounts([]); return }
      try {
        const r = await listMt5Accounts()
        if (!cancelled) setAccounts(r.accounts)
      } catch {
        if (!cancelled) setAccounts([])
      }
    })()
    return () => { cancelled = true }
  }, [])

  const total = accounts?.length
  const running = accounts?.filter((a) => a.status === 'deployed').length
  const followers = accounts?.filter((a) => a.role === 'copier').length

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
        </div>
        <div className="pf-stats">
          <div><small>MT5 hisoblar</small><b>{total ?? '…'}</b></div>
          <div><small>Ishlayapti</small><b>{running ?? '…'}</b></div>
          <div><small>Follower</small><b>{followers ?? '…'}</b></div>
        </div>
      </section>

      <section className="panel" style={{ padding: '6px 6px' }}>
        <div className="drawer-group" style={{ paddingTop: 8 }}>Shaxsiy</div>
        <button type="button" className="drawer-item" onClick={onLinkAccount}>
          <Icon name="plus" size={18} />
          <span style={{ flex: 1 }}>Broker ulash</span>
          <Icon name="arrow" size={14} />
        </button>
        <button type="button" className="drawer-item" onClick={() => onNavigate('menu')}>
          <Icon name="shield" size={18} />
          <span style={{ flex: 1 }}>Xavfsizlik, til va mavzu</span>
          <Icon name="arrow" size={14} />
        </button>
        <button type="button" className="drawer-item" onClick={() => onNavigate('register')}>
          <Icon name="check" size={18} />
          <span style={{ flex: 1 }}>Ro‘yxatdan o‘tish</span>
          <Icon name="arrow" size={14} />
        </button>
      </section>

      <div className="note">
        <span>⚠️</span>
        <span>Forex va kopiya-savdo yuqori xavfli. O‘tgan natija kelajakni kafolatlamaydi. Real hisobni faqat kichik lot va aniq roziligingiz bilan ulang.</span>
      </div>

      <div className="version">CopyFX · LiderFX Mini App · v0.2.0</div>
    </div>
  )
}
