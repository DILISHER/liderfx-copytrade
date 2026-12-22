import { useState } from 'react'

// "Risk menejment" paneli: 3 xil yondashuv + valyuta juftliklari uchun lot kalkulyatori.
// Kurslar avtomatik olinmaydi: kerak bo'lsa foydalanuvchi o'z terminalidagi kursni kiritadi.

const PLANS = [
  { id: 'safe', name: 'Ehtiyotkor', risk: 0.5, rr: 2, day: 2, text: 'Yangi boshlaganlar va katta depozit uchun. Balans sekin o‘sadi, pasayish ham kichik bo‘ladi.' },
  { id: 'mid', name: 'Muvozanatli', risk: 1, rr: 2, day: 3, text: 'Ko‘pchilik uchun mos o‘rtacha yo‘l: o‘sish va xavf muvozanatda.' },
  { id: 'fast', name: 'Faol', risk: 2, rr: 3, day: 6, text: 'Tajribalilar uchun. Foyda tezroq bo‘lishi mumkin, lekin yo‘qotish ham tez yig‘iladi.' },
] as const

// Dollarda belgilangan usul: 0.01 lot, SL $2, TP $10.
const FIX = { lot: 0.01, sl: 2, tp: 10 }

type Quote = 'USD' | 'JPY' | 'CHF' | 'CAD' | 'GBP'

const PAIRS: { symbol: string; quote: Quote; contract: number; pip: number }[] = [
  ...['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD'].map((symbol) => ({ symbol, quote: 'USD' as const, contract: 100000, pip: 0.0001 })),
  ...['USDJPY', 'EURJPY', 'GBPJPY'].map((symbol) => ({ symbol, quote: 'JPY' as const, contract: 100000, pip: 0.01 })),
  { symbol: 'USDCHF', quote: 'CHF', contract: 100000, pip: 0.0001 },
  { symbol: 'USDCAD', quote: 'CAD', contract: 100000, pip: 0.0001 },
  { symbol: 'EURGBP', quote: 'GBP', contract: 100000, pip: 0.0001 },
  { symbol: 'XAUUSD', quote: 'USD', contract: 100, pip: 0.1 },
]

// Qaysi kurs kerak: kotirovka valyutasini dollarga o'girish uchun.
const RATE_PAIR: Record<Quote, string | null> = { USD: null, JPY: 'USDJPY', CHF: 'USDCHF', CAD: 'USDCAD', GBP: 'GBPUSD' }

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const toNum = (s: string) => Number(s.replace(',', '.'))
const money = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: v < 0.01 ? 4 : v < 1 ? 3 : 2 })

// 1.00 lot uchun 1 pip narxi (USD). Kurs kerak bo‘lib kiritilmagan bo‘lsa NaN.
function pipUsd(pair: (typeof PAIRS)[number], cent: boolean, rates: Record<string, string>) {
  const inQuote = pair.contract * pair.pip * (cent ? 0.01 : 1)
  const ratePair = RATE_PAIR[pair.quote]
  if (!ratePair) return inQuote
  const rate = toNum(rates[ratePair] ?? '')
  if (!(rate > 0)) return NaN
  return pair.quote === 'GBP' ? inQuote * rate : inQuote / rate
}

export function RiskGuide({ balance, cent }: { balance: number | null; cent: boolean }) {
  const [planId, setPlanId] = useState<(typeof PLANS)[number]['id'] | 'fix'>('mid')
  const [deposit, setDeposit] = useState(balance != null && balance > 0 ? String(Math.round(balance * 100) / 100) : '')
  const [risk, setRisk] = useState('1')
  const [symbol, setSymbol] = useState('EURUSD')
  const [stop, setStop] = useState('30')
  const [take, setTake] = useState('60')
  const [rates, setRates] = useState<Record<string, string>>({})
  const [isCent, setIsCent] = useState(cent)

  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[1]
  const fixed = planId === 'fix'
  const pair = PAIRS.find((p) => p.symbol === symbol)!
  const ratePair = RATE_PAIR[pair.quote]

  const usdBalance = toNum(deposit)
  const riskPct = toNum(risk)
  const rateValue = toNum(ratePair ? rates[ratePair] ?? '' : '')
  const pipValue = pipUsd(pair, isCent, rates)
  const stopPips = fixed ? FIX.sl / (FIX.lot * pipValue) : toNum(stop)
  const takePips = fixed ? FIX.tp / (FIX.lot * pipValue) : toNum(take)

  const riskUsd = fixed ? FIX.sl : (usdBalance * riskPct) / 100
  const ready = stopPips > 0 && pipValue > 0 && (fixed || (usdBalance > 0 && riskPct > 0 && riskPct <= 100))
  const exact = ready ? riskUsd / (stopPips * pipValue) : 0
  const lot = fixed ? FIX.lot : Math.floor(exact * 100 + 1e-9) / 100
  const loss = lot * stopPips * pipValue
  const profit = takePips > 0 ? lot * takePips * pipValue : 0
  const pips = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 10) / 10) : '')

  const pickPlan = (id: typeof planId) => {
    setPlanId(id)
    const next = PLANS.find((p) => p.id === id)
    if (!next) return
    setRisk(String(next.risk))
    if (toNum(stop) > 0) setTake(String(toNum(stop) * next.rr))
  }

  return (
    <details className="cs2-details rg">
      <summary>
        <span>Risk menejment</span>
        <small>4 xil yondashuv va lot kalkulyatori</small>
      </summary>
      <div className="cs2-body">
        <div className="seg seg-sm">
          {PLANS.map((p) => (
            <button key={p.id} type="button" className={p.id === planId ? 'active' : ''} onClick={() => pickPlan(p.id)}>{p.name}</button>
          ))}
          <button type="button" className={fixed ? 'active' : ''} onClick={() => pickPlan('fix')}>$2 / $10</button>
        </div>
        {fixed ? (
          <>
            <p className="cfx-hint">Har bitimda zarar chegarasi $2, foyda maqsadi $10. Lot 0.01.</p>
            <div className="stats-strip">
              <div><small>Stop Loss</small><strong className="down">$2</strong></div>
              <div><small>Take Profit</small><strong className="up">$10</strong></div>
              <div><small>Risk : foyda</small><strong>1 : 5</strong></div>
            </div>
            <ul className="rg-list">
              <li>1 ta foydali bitim 5 ta zararni qoplaydi.</li>
              <li>10 bitimdan 2 tasi foydali bo‘lsa: +$20 − $16 = <b>+$4</b>. 1 tasi bo‘lsa: +$10 − $18 = <b>−$8</b>.</li>
              <li>Zararsiz ishlash uchun kamida 6 tadan 1 tasi (≈17%) foydali bo‘lishi kerak; spred bilan bundan ham ko‘proq.</li>
              <li>Zaif tomoni: TP uzoq, unga narx kamroq yetadi va ketma-ket zararlar ko‘p bo‘ladi. 10 ta ketma-ket zarar = $20.</li>
              <li>$2 balansning 2% idan oshmasligi uchun balans kamida $100 bo‘lsin{usdBalance > 0 ? ` (sizda bitim riski ${fmt((FIX.sl / usdBalance) * 100)}%)` : ''}.</li>
              <li>Real puldan oldin demo hisobda kamida 50 ta bitim bilan sinab, foydali bitimlar foizini o‘lchang.</li>
            </ul>
          </>
        ) : (
          <>
        <p className="cfx-hint">{plan.text}</p>
        <div className="stats-strip">
          <div><small>Bitim riski</small><strong>{plan.risk}%</strong></div>
          <div><small>Risk : foyda</small><strong>1 : {plan.rr}</strong></div>
          <div><small>Kunlik limit</small><strong>{plan.day}%</strong></div>
        </div>
        <ul className="rg-list">
          <li>Har bitimda balansning {plan.risk}% idan ortig‘ini xavfga qo‘ymang, Stop Loss albatta qo‘yilsin.</li>
          <li>Take Profit Stop Loss’dan {plan.rr} baravar uzoq. Shunda 10 bitimdan {Math.floor(10 / (plan.rr + 1)) + 1} tasi foydali bo‘lsa ham natija musbat (spred va komissiyasiz hisobda).</li>
          <li>Kunlik zarar {plan.day}% ga yetsa, o‘sha kuni savdo to‘xtatiladi.</li>
          <li>Ketma-ket 10 ta zarar balansni taxminan {fmt((1 - (1 - plan.risk / 100) ** 10) * 100)}% ga kamaytiradi.</li>
        </ul>
          </>
        )}
        <p className="cfx-hint">Hech bir usul foydani kafolatlamaydi. Natija strategiya va bozorga bog‘liq.</p>

        <div className="cfx-label">Lot kalkulyatori</div>
        <div className="cfx-grid">
          <label className="cfx-field"><span>Balans, $</span><input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="1000" /></label>
          <label className="cfx-field"><span>Risk, %</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} /></label>
          <label className="cfx-field">
            <span>Juftlik</span>
            <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
              {PAIRS.map((p) => <option key={p.symbol} value={p.symbol}>{p.symbol}</option>)}
            </select>
          </label>
          <label className="cfx-field">
            <span>Hisob turi</span>
            <select value={isCent ? 'cent' : 'std'} onChange={(e) => setIsCent(e.target.value === 'cent')}>
              <option value="std">Standart</option>
              <option value="cent">Cent</option>
            </select>
          </label>
          <label className="cfx-field"><span>Stop Loss, pips</span><input inputMode="decimal" value={fixed ? pips(stopPips) : stop} readOnly={fixed} onChange={(e) => setStop(e.target.value)} /></label>
          <label className="cfx-field"><span>Take Profit, pips</span><input inputMode="decimal" value={fixed ? pips(takePips) : take} readOnly={fixed} onChange={(e) => setTake(e.target.value)} /></label>
        </div>
        {ratePair && (
          <label className="cfx-field"><span>{ratePair} kursi (terminaldan)</span><input inputMode="decimal" value={rates[ratePair] ?? ''} onChange={(e) => setRates({ ...rates, [ratePair]: e.target.value })} /></label>
        )}

        <div className="cfx-label">Juftliklar qiymati (0.01 lot)</div>
        <table className="rg-table">
          <thead><tr><th>Juftlik</th><th>1 pip</th><th>{fixed ? 'SL $2' : 'SL'}</th><th>{fixed ? 'TP $10' : 'TP'}</th></tr></thead>
          <tbody>
            {PAIRS.map((p) => {
              const v = pipUsd(p, isCent, rates) * FIX.lot
              const cell = (usd: number, own: number) => (fixed ? `${pips(usd / v)} pips` : own > 0 ? `$${money(own * v)}` : '—')
              return (
                <tr key={p.symbol} className={p.symbol === symbol ? 'active' : ''} onClick={() => setSymbol(p.symbol)}>
                  <td>{p.symbol}</td>
                  {v > 0
                    ? <><td>${money(v)}</td><td className="down">{cell(FIX.sl, stopPips)}</td><td className="up">{cell(FIX.tp, takePips)}</td></>
                    : <td colSpan={3}>{RATE_PAIR[p.quote]} kursi kerak</td>}
                </tr>
              )
            })}
          </tbody>
        </table>

        {!ready && <p className="cfx-hint">{ratePair && !(rateValue > 0) ? `${ratePair} kursini kiriting.` : 'Balans, risk va Stop Loss ni kiriting.'}</p>}
        {ready && lot < 0.01 && (
          <p className="mt5-error">Eng kichik lot (0.01) ham belgilangan riskdan katta: zarar ${fmt(0.01 * stopPips * pipValue)}, limit ${fmt(riskUsd)}. Bu bitimni ochmaslik ma’qul.</p>
        )}
        {ready && lot >= 0.01 && (
          <>
            <div className="stats-strip">
              <div><small>Lot</small><strong>{lot.toFixed(2)}</strong></div>
              <div><small>Zarar (SL)</small><strong className="down">−${fmt(loss)}</strong></div>
              <div><small>Foyda (TP)</small><strong className="up">{profit ? `+$${fmt(profit)}` : '—'}</strong></div>
            </div>
            <p className="cfx-hint">1 pip = ${fmt(lot * pipValue)}. Spred, komissiya va svop hisobga olinmagan; broker shartnomasi boshqacha bo‘lishi mumkin{symbol === 'XAUUSD' ? ' (oltinda 1 pip = 0.10$ narx o‘zgarishi deb olindi)' : ''}.</p>
          </>
        )}
      </div>
    </details>
  )
}
