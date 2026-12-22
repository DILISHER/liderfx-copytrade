import { useState } from 'react'
import { PriceCalc } from './PriceCalc'

// "Risk menejment" paneli: 4 usul kartasi, 10 bitimlik sinov va narx bo'yicha kalkulyator.

type Plan = { id: string; name: string; tag: string; rr: number; riskPct?: number; riskUsd?: number; day: string; text: string; tone: string }

const PLANS: Plan[] = [
  { id: 'safe', name: 'Ehtiyotkor', tag: '0.5%', riskPct: 0.5, rr: 2, day: '2%', tone: 'green', text: 'Balans sekin o‘sadi, pasayish ham kichik. Yangi boshlaganlar uchun.' },
  { id: 'mid', name: 'Muvozanatli', tag: '1%', riskPct: 1, rr: 2, day: '3%', tone: 'blue', text: 'O‘sish va xavf o‘rtasidagi o‘rta yo‘l.' },
  { id: 'fast', name: 'Faol', tag: '2%', riskPct: 2, rr: 3, day: '6%', tone: 'orange', text: 'Foyda tezroq bo‘lishi mumkin, yo‘qotish ham tez yig‘iladi. Tajribalilar uchun.' },
  { id: 'fix', name: 'Oltin 2 / 10', tag: '2 → 10', riskUsd: 2, rr: 5, day: '3 ta zarar', tone: 'violet', text: 'Oltinda (XAUUSD) narx bo‘yicha: Stop 2$ narida, TP 10$ narida. 6 tadan 1 tasi (≈17%) foydali bo‘lsa zararsiz; spred bilan ko‘proq kerak (spred 0.3$ bo‘lsa, u stopning 15% i).' },
]

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${fmt(Math.abs(v))}`

function simulate(plan: Plan, start: number, wins: boolean[]) {
  let bal = start
  let peak = start
  let dd = 0
  const steps = wins.map((win) => {
    const risk = plan.riskUsd ?? (bal * plan.riskPct!) / 100
    const pnl = win ? risk * plan.rr : -Math.min(risk, bal)
    bal += pnl
    peak = Math.max(peak, bal)
    if (peak > 0) dd = Math.max(dd, ((peak - bal) / peak) * 100)
    return { win, pnl, bal }
  })
  return { steps, bal, dd, net: bal - start }
}

export function RiskGuide({ balance, cent }: { balance: number | null; cent: boolean }) {
  const [planId, setPlanId] = useState('mid')
  const [start, setStart] = useState('1000')
  const [wins, setWins] = useState<boolean[]>([true, false, false, true, false, false, true, false, true, false])

  const [fixLot, setFixLot] = useState('0.01')
  const [fixEntry, setFixEntry] = useState('3000')
  const [fixSide, setFixSide] = useState<'buy' | 'sell'>('buy')
  // Oltin: 1.00 lot = 100 untsiya. Pul = narx masofasi × 100 × lot (cent hisobda 100 barobar kichik).
  const perDollar = (cent ? 1 : 100) * Math.max(0, Number(fixLot.replace(',', '.')) || 0)
  const entry = Number(fixEntry.replace(',', '.'))
  const dir = fixSide === 'buy' ? 1 : -1
  const plans = PLANS.map((p) => (p.id === 'fix' ? { ...p, riskUsd: 2 * perDollar } : p))
  const plan = plans.find((p) => p.id === planId)!
  const startValue = Number(start.replace(',', '.'))
  const ok = startValue > 0
  const results = plans.map((p) => ({ p, r: simulate(p, ok ? startValue : 0, wins) }))
  const current = results.find((x) => x.p.id === planId)!.r
  const winCount = wins.filter(Boolean).length
  const setCount = (n: number) => setWins(Array.from({ length: 10 }, (_, i) => Math.floor(((i + 1) * n) / 10) > Math.floor((i * n) / 10)))

  return (
    <details className="cs2-details rg">
      <summary>
        <span>Risk menejment</span>
        <small>4 usul, 10 bitimlik sinov va narx kalkulyatori</small>
      </summary>
      <div className="cs2-body">
        <div className="rg-plans">
          {plans.map((p) => (
            <button key={p.id} type="button" className={`rg-plan ${p.tone}${p.id === planId ? ' active' : ''}`} onClick={() => setPlanId(p.id)}>
              <span>{p.name}</span>
              <b>{p.tag}</b>
              <small>risk : foyda 1 : {p.rr}</small>
            </button>
          ))}
        </div>
        <div className={`rg-about ${plan.tone}`}>
          <p>{plan.text}</p>
          <div>
            <span>Bitim riski <b>{plan.riskUsd != null ? `$${fmt(plan.riskUsd)}` : plan.tag}</b></span>
            <span>Foyda maqsadi <b>{plan.riskUsd != null ? `$${fmt(plan.riskUsd * plan.rr)}` : `${plan.riskPct! * plan.rr}%`}</b></span>
            <span>Kunlik limit <b>{plan.day}</b></span>
          </div>
        </div>

        {planId === 'fix' && (
          <>
            <div className="seg seg-sm" style={{ marginTop: 10 }}>
              <button type="button" className={fixSide === 'buy' ? 'active' : ''} onClick={() => setFixSide('buy')}>BUY</button>
              <button type="button" className={fixSide === 'sell' ? 'active' : ''} onClick={() => setFixSide('sell')}>SELL</button>
            </div>
            <div className="cfx-grid">
              <label className="cfx-field"><span>Entry narxi</span><input inputMode="decimal" value={fixEntry} onChange={(e) => setFixEntry(e.target.value)} /></label>
              <label className="cfx-field"><span>Lot</span><input inputMode="decimal" value={fixLot} onChange={(e) => setFixLot(e.target.value)} /></label>
            </div>
            <div className="stats-strip">
              <div><small>Stop Loss</small><strong className="down">{entry > 0 ? fmt(entry - 2 * dir) : '—'}</strong></div>
              <div><small>Entry</small><strong>{entry > 0 ? fmt(entry) : '—'}</strong></div>
              <div><small>Take Profit</small><strong className="up">{entry > 0 ? fmt(entry + 10 * dir) : '—'}</strong></div>
            </div>
            <table className="rg-table">
              <thead><tr><th>Lot{cent ? ' (cent)' : ''}</th><th>SL urilsa</th><th>TP urilsa</th></tr></thead>
              <tbody>
                {['0.01', '0.05', '0.10', '0.50', '1.00'].map((l) => (
                  <tr key={l} className={Number(fixLot.replace(',', '.')) === Number(l) ? 'active' : ''} onClick={() => setFixLot(l)}>
                    <td>{l}</td>
                    <td className="down">−${fmt(2 * (cent ? 1 : 100) * Number(l))}</td>
                    <td className="up">+${fmt(10 * (cent ? 1 : 100) * Number(l))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div className="rg-title">10 bitimlik sinov</div>
        <p className="cfx-hint">Balansni yozing va bitimlarni bosib foydali (✓) yoki zararli (✕) qiling.</p>
        <label className="cfx-field"><span>Boshlang‘ich balans, $</span><input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        {balance != null && balance > 0 && (
          <button type="button" className="link-btn" onClick={() => setStart(String(Math.round(balance * 100) / 100))}>Hisobim balansini qo‘yish (${fmt(balance)})</button>
        )}
        <div className="rg-trades">
          {wins.map((w, i) => (
            <button key={i} type="button" className={w ? 'win' : 'loss'} aria-label={`${i + 1}-bitim: ${w ? 'foydali' : 'zararli'}`} onClick={() => setWins(wins.map((x, j) => (j === i ? !x : x)))}>
              <small>{i + 1}</small>{w ? '✓' : '✕'}
            </button>
          ))}
        </div>
        <label className="rg-range">
          <span>Foydali bitimlar: <b>{winCount} / 10</b></span>
          <input type="range" min={0} max={10} value={winCount} onChange={(e) => setCount(Number(e.target.value))} />
        </label>

        {ok ? (
          <>
            <table className="rg-table">
              <thead><tr><th>Usul</th><th>Yakuniy</th><th>Natija</th><th>Eng katta pasayish</th></tr></thead>
              <tbody>
                {results.map(({ p, r }) => (
                  <tr key={p.id} className={p.id === planId ? 'active' : ''} onClick={() => setPlanId(p.id)}>
                    <td>{p.name}<small>riski ${fmt(p.riskUsd ?? (startValue * p.riskPct!) / 100)} ({fmt(p.riskUsd ? (p.riskUsd / startValue) * 100 : p.riskPct!)}%)</small></td>
                    <td>${fmt(r.bal)}</td>
                    <td className={r.net >= 0 ? 'up' : 'down'}>{signed(r.net)}</td>
                    <td>{fmt(r.dd)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="cfx-hint">
              Usullarni “riski” bo‘yicha solishtiring: ko‘proq tikilgan usul yutganda ko‘proq oladi, yutqazganda ko‘proq yo‘qotadi. Oltin 2 / 10 da pul lotga bog‘liq: lotni yuqorida o‘zgartiring.
            </p>
            <details className="rg-steps">
              <summary>{plan.name}: bitimma-bitim ko‘rish</summary>
              <table className="rg-table">
                <tbody>
                  {current.steps.map((s, i) => (
                    <tr key={i}><td>{i + 1}-bitim</td><td className={s.win ? 'up' : 'down'}>{signed(s.pnl)}</td><td>${fmt(s.bal)}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
            <p className="cfx-hint">
              Bu faraziy sinov, prognoz emas. Unda hamma usulga bir xil natija berilgan, aslida TP qancha uzoq bo‘lsa, unga shuncha kam yetiladi. Spred va komissiya hisobga olinmagan.
            </p>
          </>
        ) : <p className="cfx-hint">Balansni kiriting.</p>}

        <PriceCalc balance={balance} cent={cent} riskPct={plan.riskPct} riskUsd={plan.riskUsd} planName={plan.name} />
      </div>
    </details>
  )
}
