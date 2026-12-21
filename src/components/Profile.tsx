import { useEffect, useState } from 'react'
import { getBackendSession, listMt5Accounts, waitForBackendSession, type Mt5Account } from '../backend'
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

const STATUS: Record<Mt5Account['status'], string> = {
  pending: 'Kutilmoqda', deployed: 'Ishlayapti', error: 'Xato', stopped: 'To‘xtatilgan',
}
const KIND: Record<Mt5Account['accountType'], string> = { demo: 'Demo', live: 'Real', prop: 'Prop' }

// Profil = shaxsiy ma'lumot (kim, qaysi hisoblar, xavfsizlik). Bo'limlar bo'ylab navigatsiya menyuda (DrawerMenu).
export function Profile({ user, isTelegram, balance, copies, tradingMode, onNavigate, onLinkAccount }: Props) {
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

      <section className="panel" style={{ padding: '6px 6px' }}>
        <div className="drawer-group" style={{ paddingTop: 8 }}>Mening MT5 hisoblarim</div>
        {accounts === null && <div className="label-sm" style={{ padding: '8px 12px' }}>Yuklanmoqda…</div>}
        {accounts?.length === 0 && <div className="label-sm" style={{ padding: '8px 12px' }}>Hozircha ulangan hisob yo‘q.</div>}
        {accounts?.map((a) => (
          <button type="button" className="drawer-item" key={a.id} onClick={() => onNavigate('accounts')}>
            <Icon name="layers" size={18} />
            <span style={{ flex: 1, minWidth: 0 }}>
              {a.loginMasked} <small className="label-sm">· {a.server}</small>
            </span>
            <small className="label-sm">{KIND[a.accountType]} · {STATUS[a.status]}</small>
          </button>
        ))}
        <button type="button" className="drawer-item" onClick={onLinkAccount}>
          <Icon name="plus" size={18} />
          <span style={{ flex: 1 }}>MT5 hisob ulash</span>
          <Icon name="arrow" size={14} />
        </button>
      </section>

      <section className="panel" style={{ padding: '6px 6px' }}>
        <div className="drawer-group" style={{ paddingTop: 8 }}>Shaxsiy</div>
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
