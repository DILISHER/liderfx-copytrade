import { useEffect, useState } from 'react'
import { getBackendSession, getTraderProfile, listPublicTraders, waitForBackendSession, type PublicTrader, type TraderProfile } from '../backend'
import { Icon } from './Icons'
import { openSocial, SOCIAL_NETWORKS } from './TraderSocials'

const STYLE = { scalper: 'Skalper', day: 'Day treyder', swing: 'Swing treyder' }
const hold = (m: number) => (m < 60 ? `${m} daqiqa` : m < 1440 ? `${Math.round(m / 60)} soat` : `${Math.round(m / 1440)} kun`)
const pc = (v: number | null) => (v == null ? '—' : `${v}%`)

// Ulangan (haqiqiy) treyderlar ro'yxati va sahifasi: raqamlar broker tarixidan.
export function RealTraders() {
  const [list, setList] = useState<PublicTrader[]>([])
  const [profile, setProfile] = useState<TraderProfile | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (cancelled || !getBackendSession()) return
      listPublicTraders().then((items) => { if (!cancelled) setList(items) }).catch(() => {})
    })()
    return () => { cancelled = true }
  }, [])

  const open = (id: string) => {
    setError('')
    getTraderProfile(id).then(setProfile).catch((e) => setError(e instanceof Error ? e.message : 'Ochilmadi'))
  }

  if (!list.length) return null
  if (profile) return <TraderPage p={profile} onBack={() => setProfile(null)} />
  return (
    <section className="set-group">
      <div className="set-row"><Icon name="check" size={19} /><span><strong>Ulangan treyderlar</strong><small>Ma’lumot broker hisobidan</small></span></div>
      {list.map((t) => (
        <button type="button" className="set-row" key={t.id} onClick={() => open(t.id)}>
          <Icon name="user" size={19} /><span>{t.ownerName || t.loginMasked}<small>{t.server}</small></span><b aria-hidden="true">›</b>
        </button>
      ))}
      {error && <p className="st-error">{error}</p>}
    </section>
  )
}

function TraderPage({ p, onBack }: { p: TraderProfile; onBack: () => void }) {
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
        <p className="st-text">{[s && STYLE[s.style], p.server, p.tradingSince && `${p.tradingSince}-yildan`].filter(Boolean).join(' · ')}</p>
        {socials.length > 0 && (
          <div className="st-row">
            {socials.map((n) => <button type="button" className="btn-outline" key={n} onClick={() => openSocial(n, p.socials[n]!)}>{SOCIAL_NETWORKS[n].name}</button>)}
          </div>
        )}
      </div>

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
      <p className="cfx-hint">Bu treyderni nusxalash: Portfel → hisobingiz → treyderni tanlang.</p>
    </section>
  )
}
