import { useEffect, useRef, useState } from 'react'
import { getBackendSession, getTraderProfile, listPublicTraders, peekPublicTraders, peekTraderProfile, waitForBackendSession, type PublicTrader, type TraderProfile } from '../backend'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { RiskMeter } from './TraderCard'
import { useT } from '../i18n'
import type { RiskLevel } from '../types'
import { TraderPage } from './TraderPage'
import { useBackHandler } from '../hooks/useBack'

const STYLE = { scalper: 'Skalper', day: 'Day treyder', swing: 'Swing treyder' }
const pc = (v: number | null) => (v == null ? '—' : `${v}%`)

// Namunaviy kartalar bilan bir xil ko'rsatkichlar: oxirgi 30 kun ROI va risk darajasi (pasayishdan).
function roi30(curve: [number, number][] | undefined) {
  if (!curve?.length) return null
  const since = Date.now() / 1000 - 30 * 86400
  const before = [...curve].reverse().find(([t]) => t < since)?.[1] ?? 0
  return Math.round(((1 + curve[curve.length - 1][1] / 100) / (1 + before / 100) - 1) * 1000) / 10
}
const riskOf = (drawdown: number): RiskLevel => (drawdown < 8 ? 'low' : drawdown < 20 ? 'medium' : 'high')

// mine: profildagi "Mening treyder sahifam"; aks holda Treyderlar bo'limida ro'yxatdan o'tgan treyderlar.
export function RealTraders({ mine = false, query = '', onCount, onProfile }: { mine?: boolean; query?: string; onCount?: (n: number) => void; onProfile?: (open: boolean) => void }) {
  // Avval oxirgi saqlangan ro'yxat ko'rsatiladi, keyin serverdagisi bilan almashadi.
  const visible = (items: PublicTrader[]) => items.filter((t) => (mine ? t.own : t.listed || t.own)).sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const [stats, setStats] = useState<Record<string, TraderProfile>>(() => Object.fromEntries(
    (peekPublicTraders() ?? []).flatMap((t) => { const p = peekTraderProfile(t.id); return p ? [[t.id, p]] : [] }),
  ))
  const [list, setList] = useState<PublicTrader[] | null>(() => { const items = peekPublicTraders(); return items ? visible(items) : null })
  const wanted = useRef('')
  const [profile, setProfile] = useState<TraderProfile | null>(null)
  const [error, setError] = useState('')

  const open = (id: string) => {
    setError('')
    wanted.current = id
    const saved = peekTraderProfile(id)
    if (saved) setProfile(saved)
    getTraderProfile(id).then((p) => { if (wanted.current === id) setProfile(p) }).catch((e) => setError(e instanceof Error ? e.message : 'Ochilmadi'))
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      const items = getBackendSession() ? await listPublicTraders().catch(() => null) : null
      if (cancelled) return
      if (!items) { setList((previous) => previous ?? []); return }
      const shown = visible(items)
      setList(shown)
      if (mine && shown.length === 1) open(shown[0].id)
      if (!mine) for (const t of shown) getTraderProfile(t.id).then((p) => { if (!cancelled) setStats((x) => ({ ...x, [t.id]: p })) }).catch(() => {})
    })()
    return () => { cancelled = true }
  }, [mine])

  const q = query.trim().toLowerCase()
  const found = (list ?? []).filter((t) => !q || (t.ownerName || t.loginMasked).toLowerCase().includes(q))
  useEffect(() => { onCount?.(found.length) }, [found.length, onCount])

  const opened = profile !== null
  useBackHandler(opened ? () => { wanted.current = ''; setProfile(null) } : null)
  useEffect(() => {
    onProfile?.(opened)
    if (opened) window.scrollTo({ top: 0, behavior: 'auto' })
  }, [opened, onProfile])

  if (profile) return <TraderPage p={profile} onChanged={() => open(profile.id)} />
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
// Asosiy ekranda ham ishlatiladi (u yerda tugmasiz).
export function RealCard({ t, p, onOpen, noButton = false }: { t: PublicTrader; p?: TraderProfile; onOpen: () => void; noButton?: boolean }) {
  const tr = useT()
  const s = p?.stats
  const roi = roi30(s?.curve)
  const level = s ? riskOf(s.maxDrawdown) : null
  const name = t.ownerName || t.loginMasked
  return (
    <div className="trader-card cfx-card">
      <button type="button" className="cfx-card-top" onClick={onOpen}>
        <div className="avatar" style={{ width: 42, height: 42 }}><span>{name.slice(0, 2).toUpperCase()}</span></div>
        <div className="tc-id">
          <div className="tc-name">{name}</div>
          <div className="tc-handle">{[t.own ? `Sizning hisobingiz ${t.loginMasked}` : null, s ? STYLE[s.style] : null, p?.tradeMode === 'demo' ? 'DEMO' : p?.tradeMode === 'live' ? 'REAL' : null].filter(Boolean).join(' · ') || t.server}</div>
        </div>
        <div className="cfx-roi">
          <strong className={roi == null || roi >= 0 ? 'up' : 'down'}>{roi == null ? '—' : `${roi > 0 ? '+' : ''}${roi}%`}</strong>
          <small>ROI 30k</small>
        </div>
      </button>
      <div className="cfx-metrics">
        <div><small>Drawdown<InfoTip term="drawdown" /></small><b>{pc(s?.maxDrawdown ?? null)}</b></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><b>{pc(s?.winRate ?? null)}</b></div>
        <div>
          <small>Risk<InfoTip term="risk" /></small>
          {level ? <span className="risk-line"><RiskMeter level={level} /><b>{tr(level)}</b></span> : <b>—</b>}
        </div>
      </div>
      {!noButton && <button type="button" className="btn-primary block" onClick={onOpen}>Profilni ochish</button>}
    </div>
  )
}
