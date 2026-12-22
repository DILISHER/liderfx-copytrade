import { useState } from 'react'

// "Risk menejment" paneli: 3 xil yondashuv + valyuta juftliklari uchun lot kalkulyatori.
// Kurslar avtomatik olinmaydi: kerak bo'lsa foydalanuvchi o'z terminalidagi kursni kiritadi.

const PLANS = [
  { id: 'safe', name: 'Ehtiyotkor', risk: 0.5, rr: 2, day: 2, text: 'Yangi boshlaganlar va katta depozit uchun. Balans sekin o‘sadi, pasayish ham kichik bo‘ladi.' },
  { id: 'mid', name: 'Muvozanatli', risk: 1, rr: 2, day: 3, text: 'Ko‘pchilik uchun mos o‘rtacha yo‘l: o‘sish va xavf muvozanatda.' },
  { id: 'fast', name: 'Faol', risk: 2, rr: 3, day: 6, text: 'Tajribalilar uchun. Foyda tezroq bo‘lishi mumkin, lekin yo‘qotish ham tez yig‘iladi.' },
] as const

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

export function RiskGuide({ balance, cent }: { balance: number | null; cent: boolean }) {
  const [planId, setPlanId] = useState<(typeof PLANS)[number]['id']>('mid')
  const [deposit, setDeposit] = useState(balance != null && balance > 0 ? String(Math.round(balance * 100) / 100) : '')
  const [risk, setRisk] = useState('1')
  const [symbol, setSymbol] = useState('EURUSD')
  const [stop, setStop] = useState('30')
  const [take, setTake] = useState('60')
  const [rate, setRate] = useState('')
  const [isCent, setIsCent] = useState(cent)

  const plan = PLANS.find((p) => p.id === planId)!
  const pair = PAIRS.find((p) => p.symbol === symbol)!
  const ratePair = RATE_PAIR[pair.quote]

  const usdBalance = toNum(deposit)
  const riskPct = toNum(risk)
  const stopPips = toNum(stop)
  const takePips = toNum(take)
  const rateValue = toNum(rate)

  const inQuote = pair.contract * pair.pip * (isCent ? 0.01 : 1)
  const pipValue = pair.quote === 'USD' ? inQuote
    : !(rateValue > 0) ? NaN
      : pair.quote === 'GBP' ? inQuote * rateValue : inQuote / rateValue

  const riskUsd = (usdBalance * riskPct) / 100
  const ready = usdBalance > 0 && riskPct > 0 && riskPct <= 100 && stopPips > 0 && pipValue > 0
  const exact = ready ? riskUsd / (stopPips * pipValue) : 0
  const lot = Math.floor(exact * 100 + 1e-9) / 100
  const loss = lot * stopPips * pipValue
  const profit = takePips > 0 ? lot * takePips * pipValue : 0

  const pickPlan = (id: typeof planId) => {
    const next = PLANS.find((p) => p.id === id)!
    setPlanId(id)
    setRisk(String(next.risk))
    if (stopPips > 0) setTake(String(stopPips * next.rr))
  }

  return (
    <details className="cs2-details rg">
      <summary>
        <span>Risk menejment</span>
        <small>3 xil yondashuv va lot kalkulyatori</small>
      </summary>
      <div className="cs2-body">
        <div className="seg seg-sm">
          {PLANS.map((p) => (
            <button key={p.id} type="button" className={p.id === planId ? 'active' : ''} onClick={() => pickPlan(p.id)}>{p.name}</button>
          ))}
        </div>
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
        <p className="cfx-hint">Hech bir usul foydani kafolatlamaydi. Natija strategiya va bozorga bog‘liq.</p>

        <div className="cfx-label">Lot kalkulyatori</div>
        <div className="cfx-grid">
          <label className="cfx-field"><span>Balans, $</span><input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="1000" /></label>
          <label className="cfx-field"><span>Risk, %</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} /></label>
          <label className="cfx-field">
            <span>Juftlik</span>
            <select value={symbol} onChange={(e) => { setSymbol(e.target.value); setRate('') }}>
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
          <label className="cfx-field"><span>Stop Loss, pips</span><input inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} /></label>
          <label className="cfx-field"><span>Take Profit, pips</span><input inputMode="decimal" value={take} onChange={(e) => setTake(e.target.value)} /></label>
        </div>
        {ratePair && (
          <label className="cfx-field"><span>{ratePair} kursi (terminaldan)</span><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
        )}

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
