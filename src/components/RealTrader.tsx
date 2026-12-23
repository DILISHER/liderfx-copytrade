import { useEffect, useState } from 'react'
import { getBackendSession, getTraderProfile, listPublicTraders, waitForBackendSession, type PublicTrader, type TraderProfile } from '../backend'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { TraderPage } from './TraderPage'

const STYLE = { scalper: 'Skalper', day: 'Day treyder', swing: 'Swing treyder' }
const pc = (v: number | null) => (v == null ? '—' : `${v}%`)

// mine: profildagi "Mening treyder sahifam"; aks holda Treyderlar bo'limida ro'yxatdan o'tgan treyderlar.
export function RealTraders({ mine = false, query = '', onCount }: { mine?: boolean; query?: string; onCount?: (n: number) => void }) {
  const [stats, setStats] = useState<Record<string, TraderProfile>>({})
  const [list, setList] = useState<PublicTrader[] | null>(null)
  const [profile, setProfile] = useState<TraderProfile | null>(null)
  const [error, setError] = useState('')

  const open = (id: string) => {
    setError('')
    getTraderProfile(id).then(setProfile).catch((e) => setError(e instanceof Error ? e.message : 'Ochilmadi'))
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      const items = getBackendSession() ? await listPublicTraders().catch(() => []) : []
      if (cancelled) return
      const shown = items.filter((t) => (mine ? t.own : t.listed)).sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      setList(shown)
      if (mine && shown.length === 1) open(shown[0].id)
      if (!mine) for (const t of shown) getTraderProfile(t.id).then((p) => { if (!cancelled) setStats((x) => ({ ...x, [t.id]: p })) }).catch(() => {})
    })()
    return () => { cancelled = true }
  }, [mine])

  const q = query.trim().toLowerCase()
  const found = (list ?? []).filter((t) => !q || (t.ownerName || t.loginMasked).toLowerCase().includes(q))
  useEffect(() => { onCount?.(found.length) }, [found.length, onCount])

  if (profile) return <TraderPage p={profile} onBack={() => setProfile(null)} onChanged={() => open(profile.id)} />
  if (mine && list?.length === 0) return <section className="panel"><p className="st-text">Treyder hisobi ulanmagan. Profil → Broker ulash → Treyder.</p></section>
  if (!mine) return (
    <>
      {found.map((t) => <RealCard key={t.id} t={t} p={stats[t.id]} onOpen={() => open(t.id)} />)}
      {error && <p className="st-error">{error}</p>}
    </>
  )
  if (!list?.length) return null
  return (
    <section className="set-group">
      {list.map((t) => (
        <button type="button" className="set-row" key={t.id} onClick={() => open(t.id)}>
          <Icon name="user" size={19} /><span>{t.ownerName || t.loginMasked}<small>{t.server}{t.score ? ` · reyting ${t.score}` : ''}</small></span><b aria-hidden="true">›</b>
        </button>
      ))}
      {error && <p className="st-error">{error}</p>}
    </section>
  )
}

// Treyderlar ro'yxatidagi karta: namunaviy treyderlar kartasi bilan bir xil ko'rinish.
function RealCard({ t, p, onOpen }: { t: PublicTrader; p?: TraderProfile; onOpen: () => void }) {
  const s = p?.stats
  const name = t.ownerName || t.loginMasked
  return (
    <div className="trader-card cfx-card">
      <button type="button" className="cfx-card-top" onClick={onOpen}>
        <div className="avatar" style={{ width: 42, height: 42 }}><span>{name.slice(0, 2).toUpperCase()}</span></div>
        <div className="tc-id">
          <div className="tc-name">{name}</div>
          <div className="tc-handle">{[s ? STYLE[s.style] : null, p?.tradeMode === 'demo' ? 'DEMO' : p?.tradeMode === 'live' ? 'REAL' : null].filter(Boolean).join(' · ') || t.server}</div>
        </div>
        <div className="cfx-roi">
          <strong className={!s || s.returnPct >= 0 ? 'up' : 'down'}>{s ? `${s.returnPct > 0 ? '+' : ''}${s.returnPct}%` : '—'}</strong>
          <small>Daromad</small>
        </div>
      </button>
      <div className="cfx-metrics">
        <div><small>Drawdown<InfoTip term="drawdown" /></small><b>{pc(s?.maxDrawdown ?? null)}</b></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><b>{pc(s?.winRate ?? null)}</b></div>
        <div><small>Reyting</small><b>{t.score || '—'}</b></div>
      </div>
      <button type="button" className="btn-primary block" onClick={onOpen}>Profilni ochish</button>
    </div>
  )
}
