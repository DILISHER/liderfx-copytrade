import { useMemo, useState } from 'react'
import { Icon } from './Icons'
import { EquityChart } from './EquityChart'
import { useHistory } from './TradingPages'
import { normalizeBalance, peekCache, type Mt5Account } from '../backend'
import { money } from '../utils/format'
import type { Tab } from '../types'

interface Props {
  user?: { id?: number; first_name: string; last_name?: string; username?: string; photo_url?: string } | null
  isTelegram: boolean
  balance: number
  copies: number
  unread: number
  tradingMode: 'demo' | 'live'
  onNavigate: (t: Tab) => void
  onOpenMt5: () => void
}

type IconName = Parameters<typeof Icon>[0]['name']
type Row = { icon: IconName; label: string; right?: string; badge?: string; go: () => void }

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 0)}`

// Profil = shaxsiy hisob (CopyFX prototipi): kimligim, natijam, hisob, xavfsizlik va sozlamalar.
// Bozor, tahlil va moliya asboblari chap menyuda (☰).
export function Profile({ user, isTelegram, copies, unread, onNavigate, onOpenMt5 }: Props) {
  const name = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Mehmon'
  const verified = Boolean(user && isTelegram)
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
  const [tab, setTab] = useState<'curve' | 'daily'>('curve')

  const { trades } = useHistory()
  const accounts = peekCache<{ accounts: Mt5Account[] }>('mt5:accounts')?.accounts ?? []
  const copierCount = accounts.filter((a) => a.role === 'copier').length
  const nCopies = Math.max(copies, copierCount)
  const cur = useMemo(() => new Map(accounts.map((a) => [a.id, a.currency])), [accounts])
  const stats = useMemo(() => {
    const rows = trades
      .filter((t) => t.closeTime)
      .map((t) => ({ at: t.closeTime as number, p: normalizeBalance(num(t.profit), cur.get(t.accountId ?? '') ?? null) || 0 }))
      .sort((a, b) => a.at - b.at)
    const curve = [0]
    let v = 0
    for (const r of rows) { v += r.p; curve.push(v) }
    const days: { d: string; p: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000)
      const key = day.toDateString()
      days.push({ d: String(day.getDate()), p: rows.filter((r) => new Date(r.at).toDateString() === key).reduce((s, r) => s + r.p, 0) })
    }
    return { total: v, curve, days, count: rows.length }
  }, [trades, cur])
  const maxDay = Math.max(1, ...stats.days.map((d) => Math.abs(d.p)))

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: 'Hisob',
      rows: [
        { icon: 'layers', label: 'Broker hisobi (MT5)', go: onOpenMt5 },
        { icon: 'copy', label: 'Nusxa hajmi va risk', go: onOpenMt5 },
        { icon: 'users', label: 'Mening nusxalarim', right: `${nCopies} ta`, go: () => onNavigate('portfolio') },
        { icon: 'check', label: 'Ro‘yxatdan o‘tish', go: () => onNavigate('register') },
      ],
    },
    {
      title: 'Xavfsizlik',
      rows: [
        { icon: 'shield', label: 'Xavfsizlik markazi', go: () => onNavigate('menu') },
      ],
    },
    {
      title: 'Sozlamalar',
      rows: [
        { icon: 'bell', label: 'Bildirishnomalar', badge: unread > 0 ? String(unread) : undefined, go: () => onNavigate('notifications') },
        { icon: 'settings', label: 'Til va mavzu', right: 'O‘zbekcha', go: () => onNavigate('menu') },
        { icon: 'support', label: 'Yordam markazi', right: '@LiderFX_bot', go: () => onNavigate('support') },
      ],
    },
  ]

  return (
    <div className="screen">
      <section className="panel pf-card">
        {user?.photo_url
          ? <img className="pf-avatar lg" src={user.photo_url} alt="" />
          : <div className="pf-avatar lg">{initials}</div>}
        <div className="pf-name">{name}</div>
        <div className="pf-sub">
          {user?.username ? `@${user.username}` : verified ? 'Telegram' : 'Hisob ulanmagan'}
          {' · '}
          {verified ? <span className="up">Tasdiqlangan</span> : <span>Telegram ichida oching</span>}
        </div>
      </section>

      <div className="stats-row">
        <div><span className="lb">Nusxalar</span><b>{nCopies}</b></div>
        <div><span className="lb">Foyda</span><b className={stats.total >= 0 ? 'up' : 'down'}>{signed(stats.total)}</b></div>
        <div><span className="lb">Bitimlar</span><b>{stats.count}</b></div>
      </div>

      <div className="seg" style={{ marginTop: 12 }}>
        <button type="button" className={tab === 'curve' ? 'active' : ''} onClick={() => setTab('curve')}>Daromad</button>
        <button type="button" className={tab === 'daily' ? 'active' : ''} onClick={() => setTab('daily')}>Kunlik</button>
      </div>
      <section className="panel" style={{ padding: 14, marginTop: 10 }}>
        {tab === 'curve' ? (
          <>
            <div className="panel-top"><span className="lb">Daromad egri chizig‘i</span><span className={`pill ${stats.total >= 0 ? 'up' : 'down'}`}>{signed(stats.total)}</span></div>
            {stats.count ? <EquityChart values={stats.curve} id="pf" height={110} /> : <p className="label-sm" style={{ padding: '24px 0', textAlign: 'center' }}>Yopilgan bitimlar hali yo‘q</p>}
          </>
        ) : (
          <>
            <div className="panel-top"><span className="lb">Oxirgi 14 kun</span></div>
            <div className="daily">
              {stats.days.map((d, i) => (
                <div key={i} className="daily-col" title={`${d.d}: ${signed(d.p)}`}>
                  <i className={d.p >= 0 ? 'u' : 'd'} style={{ height: `${Math.max(4, (Math.abs(d.p) / maxDay) * 100)}%`, opacity: d.p === 0 ? 0.25 : 1 }} />
                  <small>{d.d}</small>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {sections.map((s) => (
        <section key={s.title}>
          <div className="section-head"><h3>{s.title}</h3></div>
          <div className="panel pf-list">
            {s.rows.map((r) => (
              <button type="button" className="pf-row" key={r.label} onClick={r.go}>
                <Icon name={r.icon} size={18} />
                <span className="pf-label">{r.label}</span>
                {r.badge && <span className="pf-badge">{r.badge}</span>}
                {r.right && <small className="label-sm">{r.right}</small>}
                <Icon name="chev" size={14} />
              </button>
            ))}
          </div>
        </section>
      ))}

      <div className="version">CopyFX · LiderFX Mini App · v0.3.0</div>
    </div>
  )
}
