import { useEffect, useState } from 'react'
import { getBackendSession, getTraderProfile, listPublicTraders, waitForBackendSession, type PublicTrader, type TraderProfile } from '../backend'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { Subscribe } from './Subscribe'
import { openSocial, SOCIAL_NETWORKS } from './TraderSocials'

const STYLE = { scalper: 'Skalper', day: 'Day treyder', swing: 'Swing treyder' }
const hold = (m: number) => (m < 60 ? `${m} daqiqa` : m < 1440 ? `${Math.round(m / 60)} soat` : `${Math.round(m / 1440)} kun`)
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

function TraderPage({ p, onBack, onChanged }: { p: TraderProfile; onBack: () => void; onChanged: () => void }) {
  const s = p.stats
  const socials = (['telegram', 'instagram', 'youtube'] as const).filter((n) => p.socials[n])
  const cell = (label: string, value: string) => <div className="stat-cell" key={label}><small>{label}</small><strong>{value}</strong></div>
  return (
    <section className="real-trader">
      <div className="detail-head">
        <button type="button" className="back-btn" onClick={onBack} aria-label="Orqaga"><Icon name="arrow" size={18} /></button>
        <span>Treyder profili</span>
      </div>
      <div className="panel">
        <h3 className="st-title">{p.name} {p.tradeMode && <span className={`mode-badge ${p.tradeMode === 'live' ? 'real' : 'demo'}`}>{p.tradeMode === 'live' ? 'REAL' : 'DEMO'}</span>}</h3>
        <p className="st-text">{[s && STYLE[s.style], p.score ? `Reyting ${p.score}/100` : null, p.server, p.tradingSince && `${p.tradingSince}-yildan`].filter(Boolean).join(' · ')}</p>
        {socials.length > 0 && (
          <div className="st-row">
            {socials.map((n) => <button type="button" className="btn-outline" key={n} onClick={() => openSocial(n, p.socials[n]!)}>{SOCIAL_NETWORKS[n].name}</button>)}
          </div>
        )}
      </div>

      <Subscribe key={p.id} p={p} onChanged={onChanged} />

      {!s ? <div className="panel"><p className="st-text">Broker tarixi hali tahlil qilinmagan.</p></div> : (
        <>
          <div className="panel">
            <h3 className="st-title">Risk</h3>
            <div className="stat-grid">
              {cell('1 bitimga o‘rtacha', pc(s.avgRisk))}{cell('1 bitimga eng ko‘p', pc(s.maxRisk))}{cell('Bir vaqtda eng ko‘p', pc(s.maxOpenRisk))}
              {cell('SL qo‘yilgan', pc(s.withSlPct))}{cell('Eng katta zarar', pc(s.worstLoss))}{cell('Maks. pasayish', pc(s.maxDrawdown))}
            </div>
            <p className="st-text">Risk — SL ishlaganda balansdan ketadigan ulush.{s.withSlPct < 100 && ' SL qo‘yilmagan bitimlar riskka qo‘shilmagan.'}</p>
          </div>
          <div className="panel">
            <h3 className="st-title">Statistika</h3>
            <div className="stat-grid">
              {cell('Bitimlar', String(s.trades))}{cell('G‘alaba', pc(s.winRate))}{cell('Daromad', `${s.returnPct > 0 ? '+' : ''}${s.returnPct}%`)}
              {cell('Profit factor', s.profitFactor == null ? '—' : String(s.profitFactor))}{cell('O‘rtacha ushlash', hold(s.medianHoldMinutes))}{cell('Juftliklar', s.symbols.join(', '))}
            </div>
            <p className="st-text">{new Date(s.since * 1000).toLocaleDateString('ru-RU')} dan beri yopilgan bitimlar.</p>
          </div>
        </>
      )}

      {p.proofs.length > 0 && (
        <div className="panel">
          <h3 className="st-title"><Icon name="check" size={16} /> Tasdiqlangan prop natijalari</h3>
          {p.proofs.map((x, i) => (
            <div className="sec-row" key={i}>
              <span className="sec-dot ok"><Icon name="check" size={14} /></span>
              <div><strong>{x.firm} · {x.phase}</strong><small>{x.accountSize ? `Hisob $${x.accountSize.toLocaleString('en-US')}` : ''}{x.payout ? ` · Yechilgan $${x.payout.toLocaleString('en-US')}` : ' · Pul yechilmagan'}</small></div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
