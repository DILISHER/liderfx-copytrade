import { useState } from 'react'
import { Icon } from './Icons'
import { Sparkline } from './Sparkline'
import { DnaRadar } from './DnaRadar'
import { MarketDataPanel } from './MarketDataPanel'
import { InfoTip, type Term } from './InfoTip'
import { compact, money, pct } from '../utils/format'
import { traderAxes } from '../utils/dna'
import { dnaType, traderDna, whatIf, type Period } from '../utils/analytics'
import { useT } from '../i18n'
import { EXCHANGES } from '../data/mockData'
import type { Copy, Trader } from '../types'

interface Props {
  trader: Trader
  copy?: Copy
  onBack: () => void
  onCopy: (t: Trader) => void
  onStop: (copy: Copy) => void
}

export function TraderDetail({ trader, copy, onBack, onStop }: Props) {
  const exchange = EXCHANGES.find((e) => e.id === trader.exchange)!
  const tr = useT()
  const positive = trader.roi30d >= 0
  const [period, setPeriod] = useState<Period>(30)
  const [view, setView] = useState<'overview' | 'dna' | 'trades'>('overview')
  const [whatIfAmount, setWhatIfAmount] = useState(String(trader.minCopy))
  const sim = whatIf(trader, Number(whatIfAmount) || trader.minCopy, period)
  const dna = traderDna(trader)
  const axes = traderAxes(trader)
  const type = dnaType(trader)

  return (
    <div className="screen detail">
      <div className="detail-head">
        <button className="back-btn" onClick={onBack}><Icon name="arrow" size={18} /></button>
        <span>Treyder profili</span>
      </div>

      <div className="detail-hero">
        <div className="avatar lg" style={{ background: `${trader.color}22`, borderColor: `${trader.color}55` }}>
          <span>{trader.avatar}</span>
        </div>
        <div className="detail-title">
          <div className="tc-name big">
            {trader.name}
            {trader.verified && <span className="verified"><Icon name="check" size={11} /></span>}
          </div>
          <div className="tc-handle"><Icon name="lock" size={11} /> username yopiq</div>
          <div className="tc-sub">{trader.specialties[0] ? `${trader.specialties[0]} · ` : ''}{trader.copiers.toLocaleString('en-US')} nusxalovchi</div>
        </div>
        <span className="exchange-pill" style={{ color: exchange.color, borderColor: `${exchange.color}55` }}>
          <i style={{ background: exchange.color }} /> {exchange.label}
        </span>
      </div>

      <p className="bio">{trader.bio}</p>
      <div className="tags">
        {trader.specialties.map((s) => <span className="tag" key={s}>{s}</span>)}
        {trader.age && <span className="tag">{trader.age} yosh</span>}
        {trader.tradingSince && <span className="tag">{trader.tradingSince}-yildan</span>}
        {trader.propCompanies?.map((company) => <span className="tag" key={company}>{company}</span>)}
        {trader.brokerAccounts?.map((b) => <span className="tag" key={b.id}>{b.brokerName} · {b.brokerType}</span>)}
        {trader.signalType && <span className="tag">{trader.signalType}</span>}
        <span className={`tag risk-tag risk-${trader.risk}`}>{tr(trader.risk)}</span>
      </div>

      <div className="stats-strip">
        <div><small>Umumiy ROI<InfoTip term="roi" /></small><strong className={trader.roiAllTime >= 0 ? 'up' : 'down'}>{pct(trader.roiAllTime)}</strong></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><strong>{trader.winRate}%</strong></div>
        <div><small>Maks. pasayish<InfoTip term="drawdown" /></small><strong className="down">-{trader.maxDrawdown}%</strong></div>
      </div>

      <p className="st-text"><Icon name="lock" size={13} /> Bu namuna profil. Username, ijtimoiy tarmoqlar va nusxalash obunasiz ochilmaydi; obuna ulangan treyderlar sahifasida.</p>

      <div className="seg" role="tablist" aria-label="Bo‘limlar">
        {([['overview', 'Umumiy'], ['dna', 'DNA'], ['trades', 'Bitimlar']] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
        ))}
      </div>

      {view === 'overview' && (
        <>
      <div className="chart-card">
        <div className="chart-head">
          <div>
            <small>Daromad egrisi (30 kun)<InfoTip term="curve" /></small>
            <div className={`chart-roi ${positive ? 'up' : 'down'}`}>{pct(trader.roi30d)}</div>
          </div>
          <Icon name="chart" size={20} />
        </div>
        <Sparkline values={trader.equity} positive={positive} id={`detail-${trader.id}`} height={110} />
        <div className="chart-axis"><span>30 kun oldin</span><span>Bugun</span></div>
      </div>

      <div className="whatif-card">
        <div className="whatif-head"><Icon name="chart" size={16} /> What-if simulyatsiyasi<InfoTip term="whatif" /><small>DEMO</small></div>
        <div className="whatif-controls">
          <div className="periods">
            {([7, 30, 90] as Period[]).map((p) => (
              <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>{p} kun</button>
            ))}
          </div>
          <div className="whatif-amount">
            <span>$</span>
            <input type="number" value={whatIfAmount} min={1} onChange={(e) => setWhatIfAmount(e.target.value)} />
          </div>
        </div>
        <Sparkline values={sim.values} positive={sim.pnl >= 0} id={`whatif-${trader.id}`} height={60} />
        <div className="whatif-result">
          <div><small>Yakuniy qiymat</small><strong>${money(sim.final, 2)}</strong></div>
          <div><small>Foyda</small><strong className={sim.pnl >= 0 ? 'up' : 'down'}>{pct(sim.pnlPct)}</strong></div>
        </div>
        <p className="whatif-note">Treyderning o'tgan natijalari asosida hisoblandi — kelajak uchun kafolat emas.</p>
      </div>

      <div className="stat-grid">
        <Stat label="Savdolar" value={money(trader.tradesCount)} />
        <Stat label="Boshqaruvdagi aktiv" value={`$${compact(trader.aum)}`} tip="aum" />
        <Stat label="Kopiyalaganlar" value={compact(trader.copiers)} />
      </div>

      <div className="copy-info">
        <div><small>Min. deposit<InfoTip term="mincopy" /></small><strong>${trader.minCopy}</strong></div>
        <div><small>Performance fee<InfoTip term="fee" /></small><strong>{trader.fee}%</strong></div>
        <div><small>Kopiya rejimi</small><strong>Demo</strong></div>
      </div>

        </>
      )}

      {view === 'dna' && (
        <>
      <div className="dna-card">
        <div className="dna-head">
          <small>Trader DNA · savdo uslubi barmoq izi<InfoTip term="dna" /></small>
          <div className="dna-type">{type.emoji} {type.name}</div>
          <p>{type.desc}</p>
        </div>
        {axes && <div className="dna-match"><DnaRadar trader={axes} color={trader.color} /></div>}
        <div className="dna-body">
          <div className="dna-list">
            {dna.map((m) => (
              <div className="dna-row" key={m.label}>
                <div><span>{m.label}</span><strong>{m.value}</strong></div>
                <div className="dna-track"><i style={{ width: `${m.score}%`, background: trader.color }} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>

        </>
      )}

      {view === 'trades' && (
        <>
      <MarketDataPanel trader={trader} />

      <Section title="Ochiq pozitsiyalar">
        {trader.positions.map((p) => (
          <div className="position-row" key={p.id}>
            <div className="pos-left">
              <span className={`side ${p.side}`}>{p.side === 'long' ? 'LONG' : 'SHORT'}</span>
              <div>
                <strong>{p.symbol}</strong>
                <small>{p.leverage}× · {p.openedAt}</small>
              </div>
            </div>
            <div className="pos-right">
              <strong className={p.pnl >= 0 ? 'up' : 'down'}>{pct(p.pnl)}</strong>
              <small>${money(p.size)}</small>
            </div>
          </div>
        ))}
      </Section>

      <Section title="So'nggi savdolar">
        {trader.trades.map((t) => (
          <div className="trade-row" key={t.id}>
            <span className={`side ${t.side}`}>{t.side === 'long' ? 'LONG' : 'SHORT'}</span>
            <div className="trade-sym"><strong>{t.symbol}</strong><small>{t.closedAt}</small></div>
            <strong className={t.pnl >= 0 ? 'up' : 'down'}>{pct(t.pnl)}</strong>
          </div>
        ))}
      </Section>

        </>
      )}

      <div className="detail-cta">
        {copy ? (
          <button className="btn-outline" onClick={() => onStop(copy)}>
            <Icon name="stop" size={17} /> Kopiyalashni to'xtatish
          </button>
        ) : (
          <button className="btn-primary" disabled>
            <Icon name="lock" size={17} /> Kopiyalashni boshlash
          </button>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, tone, tip }: { label: string; value: string; tone?: 'up' | 'down'; tip?: Term }) {
  return (
    <div className="stat-cell">
      <small>{label}{tip && <InfoTip term={tip} />}</small>
      <strong className={tone}>{value}</strong>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="section">
      <h3>{title}</h3>
      <div className="section-box">{children}</div>
    </div>
  )
}
