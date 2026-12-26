import { useState } from 'react'
import type { TraderProfile } from '../backend'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { Sparkline } from './Sparkline'
import { DnaRadar } from './DnaRadar'
import { Subscribe } from './Subscribe'
import { traderAxes, DNA_AXES } from '../utils/dna'
import type { Trader } from '../types'

const STYLE = { scalper: 'Skalper', day: 'Day treyder', swing: 'Swing treyder' }
const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
const COLORS = ['#3d7bff', '#2fbf86', '#f0a63a', '#a76bff']
const hold = (m: number) => (m < 60 ? `${m} daqiqa` : m < 1440 ? `${Math.round(m / 60)} soat` : `${Math.round(m / 1440)} kun`)
const pc = (v: number | null | undefined) => (v == null ? '—' : `${v}%`)
const signed = (v: number) => `${v > 0 ? '+' : ''}${v}%`
const day = (s: number) => new Date(s * 1000).toLocaleDateString('ru-RU')
const PERIODS = [[7, '7 kun'], [30, '30 kun'], [90, '90 kun'], [0, 'Hammasi']] as const

export function TraderPage({ p }: { p: TraderProfile }) {
  const s = p.stats
  const [view, setView] = useState<'overview' | 'dna' | 'trades'>('overview')
  const [period, setPeriod] = useState<number>(30)

  // Treyder ro'yxatdan o'tishda o'zi to'ldirgan ma'lumotlar.
  const a = p.about
  const about: [string, string][] = ([
    ['Savdo boshlagan', a?.tradingSince ? `${a.tradingSince}-yildan` : ''], ['Signal turi', a?.signalType ?? ''],
    ['Prop kompaniyalar', a?.propCompanies ?? ''], ['Ko‘rsatkichlar', a?.results ?? ''], ['Risk', a?.risk ?? ''],
  ] as [string, string][]).filter(([, v]) => v)

  // Tanlangan davrdagi egri: davr boshidagi qiymatga nisbatan foiz.
  const curve = s?.curve ?? []
  const since = period ? Date.now() / 1000 - period * 86400 : 0
  const before = [...curve].reverse().find(([t]) => t < since)?.[1] ?? 0
  const values = [0, ...curve.filter(([t]) => t >= since).map(([, v]) => ((1 + v / 100) / (1 + before / 100) - 1) * 100)]
  const change = values[values.length - 1]
  if (values.length === 1) values.push(0)

  // DNA namunaviy profildagi formulaning o'zi bilan, faqat haqiqiy tarixdan.
  const dnaInput = s && ({
    tradesCount: s.trades, avgHoldHours: s.medianHoldMinutes / 60, slPct: s.withSlPct, maxDrawdown: s.maxDrawdown, winRate: s.winRate,
    color: '#4a9eff', trades: s.symbols.map((symbol) => ({ symbol })), positions: [],
  } as unknown as Trader)
  const axes = dnaInput ? traderAxes(dnaInput) : null
  const months = s?.months ?? []
  const monthMax = Math.max(1, ...months.map(([, v]) => Math.abs(v)))
  // Oylar ketma-ket ko'paytiriladi (foizlar qo'shilmaydi).
  const monthsTotal = Math.round((months.reduce((x, [, v]) => x * (1 + v / 100), 1) - 1) * 1000) / 10
  const counts = s?.symbolCounts ?? []
  const countSum = counts.reduce((a, [, n]) => a + n, 0) || 1
  const c = s?.closes
  const closes = c ? ([
    ['tp', 'TP ga tegib', c.tp], ['sl', 'SL ga tegib', c.sl], ['manual', 'O‘zi yopgan', c.manual],
    ['robot', 'Robot yopgan', c.robot], ['stopout', 'Stop out', c.stopout],
  ] as const).filter(([kind, , n]) => n > 0 || kind === 'tp' || kind === 'sl' || kind === 'manual') : []
  const copiers = p.copiers
  const risks: [string, number | null][] = s ? [
    ['1 bitimga o‘rtacha risk', s.avgRisk], ['1 bitimga eng katta risk', s.maxRisk], ['Bir vaqtda eng katta risk', s.maxOpenRisk],
    ['Eng katta zarar', s.worstLoss], ['Maks. pasayish', s.maxDrawdown],
  ] : []

  return (
    <section className="real-trader tp">
      <div className="detail-hero">
        <div className="avatar lg"><span>{p.name.slice(0, 2).toUpperCase()}</span></div>
        <div className="detail-title">
          <div className="tc-name big">{p.name}{p.proofs.length > 0 && <span className="verified"><Icon name="check" size={11} /></span>}</div>
          <div className="tc-handle"><Icon name="lock" size={11} /> username yopiq</div>
          <div className="tc-sub">{[s && STYLE[s.style], p.score ? `Reyting ${p.score}/100` : null].filter(Boolean).join(' · ')}</div>
        </div>
        {p.tradeMode && <span className={`mode-badge ${p.tradeMode === 'live' ? 'real' : 'demo'}`}>{p.tradeMode === 'live' ? 'REAL' : 'DEMO'}</span>}
      </div>
      <details className="tp-about">
        <summary>Treyder haqida</summary>
        {about.length ? (
          <>
            {about.map(([label, v]) => <div className="tp-about-row" key={label}><small>{label}</small><b>{v}</b></div>)}
            <p className="st-text">Treyder o‘zi kiritgan, tekshirilmagan.</p>
          </>
        ) : <p className="st-text">{p.own ? 'To‘ldirish: Profil → Ro‘yxatdan o‘tish.' : 'Treyder hali ma’lumot to‘ldirmagan.'}</p>}
      </details>

      {!s ? <div className="panel"><p className="st-text">Broker tarixi hali tahlil qilinmagan.</p></div> : (
        <>
          <div className="stats-strip">
            <div><small>Umumiy ROI<InfoTip term="roi" /></small><strong className={s.returnPct >= 0 ? 'up' : 'down'}>{signed(s.returnPct)}</strong></div>
            <div><small>G‘alaba<InfoTip term="win" /></small><strong>{s.winRate}%</strong></div>
            <div><small>Maks. pasayish<InfoTip term="drawdown" /></small><strong className="down">-{s.maxDrawdown}%</strong></div>
          </div>

          <div className="seg" role="tablist" aria-label="Bo‘limlar">
            {([['overview', 'Umumiy'], ['dna', 'DNA'], ['trades', 'Bitimlar']] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
            ))}
          </div>

          {view === 'overview' && (
            <>
              <div className="chart-card">
                <div className="chart-head">
                  <div><small>Daromad egrisi<InfoTip term="curve" /></small><div className={`chart-roi ${change >= 0 ? 'up' : 'down'}`}>{signed(Math.round(change * 100) / 100)}</div></div>
                  <Icon name="chart" size={20} />
                </div>
                {curve.length
                  ? <Sparkline key={period} values={values} positive={change >= 0} id={`tp-${p.id}`} height={120} />
                  : <p className="st-text">Grafik broker tarixi keyingi yangilanganda chiqadi (bir soat ichida).</p>}
                <div className="cap-periods">
                  {PERIODS.map(([d, label]) => <button key={d} type="button" className={d === period ? 'on' : ''} onClick={() => setPeriod(d)}>{label}</button>)}
                </div>
              </div>

              <div className="tp-duo">
                <div className="panel tp-ring">
                  <svg viewBox="0 0 80 80" role="img" aria-label={`G‘alaba ${s.winRate}%`}>
                    <circle cx="40" cy="40" r="32" />
                    <circle cx="40" cy="40" r="32" className="val" pathLength={100} style={{ strokeDasharray: `${s.winRate} 100` }} />
                    <text x="40" y="45">{Math.round(s.winRate)}%</text>
                  </svg>
                  <small>G‘alabali bitimlar</small>
                </div>
                <div className="panel tp-nums">
                  <div><small>Bitimlar</small><b>{s.trades}</b></div>
                  <div><small>Profit factor</small><b>{s.profitFactor ?? '—'}</b></div>
                  <div><small>O‘rtacha ushlash</small><b>{hold(s.medianHoldMinutes)}</b></div>
                </div>
              </div>

              <div className="panel tp-closes">
                <h3 className="st-title">Bitimlar qanday yopilgan{c && <em>{c.known} ta bitim</em>}</h3>
                {c ? closes.map(([kind, label, n], i) => (
                  <div className={`tp-bar ${kind}`} key={kind}>
                    <div><span>{label}</span><b>{n} ta · {Math.round((n / c.known) * 100)}%</b></div>
                    <p><i style={{ width: `${(n / c.known) * 100}%`, animationDelay: `${i * 0.08}s` }} /></p>
                  </div>
                )) : <p className="st-text">Bu ma’lumot broker tarixi keyingi yangilanganda chiqadi.</p>}
              </div>

              {copiers && (
                <div className="panel tp-copiers">
                  <h3 className="st-title">Nusxalovchilar natijasi<em>{copiers.days} kun</em></h3>
                  {copiers.total ? (
                    <>
                      <div className="tp-bar">
                        <div><span>Foydada</span><b>{copiers.total} tadan {copiers.profitable} tasi</b></div>
                        <p><i style={{ width: `${(copiers.profitable / copiers.total) * 100}%` }} /></p>
                      </div>
                      <p className="st-text">Faqat real hisoblardagi shu treyderdan nusxalangan yopilgan bitimlar sanaladi.</p>
                    </>
                  ) : <p className="st-text">Oxirgi {copiers.days} kunda real hisobda nusxalangan yopilgan bitim yo‘q.</p>}
                </div>
              )}

              {months.length > 0 && (
                <div className="panel tp-monthly">
                  <h3 className="st-title">Oylik natija<em>{months.length} oy: <b className={monthsTotal >= 0 ? 'up' : 'down'}>{signed(monthsTotal)}</b></em></h3>
                  <div className="tp-mrings">
                    {months.map(([m, v], i) => (
                      <div key={m}>
                        <svg viewBox="0 0 48 48" role="img" aria-label={`${MONTHS[Number(m.slice(5)) - 1]} ${signed(v)}`} className={v >= 0 ? 'up' : 'down'}>
                          <circle cx="24" cy="24" r="20" />
                          <circle cx="24" cy="24" r="20" className="val" pathLength={100} style={{ strokeDasharray: `${(Math.abs(v) / monthMax) * 100} 100`, animationDelay: `${i * 0.08}s` }} />
                          <text x="24" y="28">{signed(v)}</text>
                        </svg>
                        <small>{MONTHS[Number(m.slice(5)) - 1]}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <details className="panel tp-risk">
                <summary>Risk</summary>
                {risks.map(([label, v], i) => (
                  <div className="tp-bar" key={label}>
                    <div><span>{label}</span><b>{pc(v)}</b></div>
                    <p><i style={{ width: `${Math.min(100, (v ?? 0) * 5)}%`, animationDelay: `${i * 0.08}s` }} /></p>
                  </div>
                ))}
                <p className="st-text">SL qo‘yilgan bitimlar: {s.withSlPct}%.{s.withSlPct < 100 && ' SL qo‘yilmagan bitimlar riskka qo‘shilmagan.'}</p>
              </details>

              {counts.length > 0 && (
                <div className="panel">
                  <h3 className="st-title">Juftliklar</h3>
                  <div className="tp-split">{counts.map(([sym, n], i) => <i key={sym} style={{ flexGrow: n, background: COLORS[i] }} />)}</div>
                  {counts.map(([sym, n], i) => <div className="tp-leg" key={sym}><i style={{ background: COLORS[i] }} /><span>{sym}</span><b>{Math.round((n / countSum) * 100)}%</b></div>)}
                </div>
              )}

              {p.fee != null && <div className="copy-info"><div><small>Performance fee<InfoTip term="fee" /></small><strong>{p.fee}%</strong></div></div>}
            </>
          )}

          {view === 'dna' && axes && (
            <div className="dna-card">
              <div className="dna-head"><small>Trader DNA · savdo uslubi barmoq izi<InfoTip term="dna" /></small><div className="dna-type">{STYLE[s.style]}</div></div>
              <div className="dna-match"><DnaRadar trader={axes} /></div>
              <div className="dna-list">
                {DNA_AXES.map((label, i) => (
                  <div className="dna-row" key={label}><div><span>{label}</span><strong>{axes[i]}</strong></div><div className="dna-track"><i style={{ width: `${axes[i]}%`, background: '#4a9eff' }} /></div></div>
                ))}
              </div>
            </div>
          )}

          {view === 'trades' && (
            <>
              <div className="panel">
                <h3 className="st-title">Ochiq pozitsiyalar</h3>
                {p.locked ? <p className="st-text"><Icon name="lock" size={13} /> Obunadan keyin ko‘rinadi.</p>
                  : p.positions?.length ? p.positions.map((x, i) => (
                    <div className="trade-row" key={i}><span className={`side ${x.side === 'BUY' ? 'long' : 'short'}`}>{x.side}</span><div className="trade-sym"><strong>{x.symbol}</strong><small>Kirish {x.entry}</small></div></div>
                  )) : <p className="st-text">Hozir ochiq bitim yo‘q.</p>}
              </div>
              <div className="panel">
                <h3 className="st-title">So‘nggi yopilganlar</h3>
                {s.recent?.length ? s.recent.map((x, i) => (
                  <div className="trade-row" key={i}><div className="trade-sym"><strong>{x.symbol}</strong><small>{day(x.time)}</small></div><strong className={x.pct >= 0 ? 'up' : 'down'}>{signed(x.pct)}</strong></div>
                )) : <p className="st-text">Ro‘yxat broker tarixi keyingi yangilanganda chiqadi.</p>}
              </div>
            </>
          )}
          <p className="st-text">{day(s.since)} dan beri yopilgan bitimlar asosida.</p>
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

      <Subscribe key={p.id} p={p} />
    </section>
  )
}
