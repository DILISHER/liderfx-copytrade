import { useState } from 'react'
import { PriceCalc } from './PriceCalc'

// "Risk menejment" paneli: 1:1 … 1:10 nisbatlar, 10 bitimlik sinov va narx bo'yicha kalkulyator.

const RATIOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

// Zararsiz bo‘lish uchun kerakli foydali bitimlar ulushi (spredsiz).
const breakeven = (rr: number) => 100 / (1 + rr)

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${fmt(Math.abs(v))}`

function simulate(riskPct: number, rr: number, start: number, wins: boolean[]) {
  let bal = start
  let peak = start
  let dd = 0
  const steps = wins.map((win) => {
    const risk = (bal * riskPct) / 100
    const pnl = win ? risk * rr : -risk
    bal += pnl
    peak = Math.max(peak, bal)
    if (peak > 0) dd = Math.max(dd, ((peak - bal) / peak) * 100)
    return { win, pnl, bal }
  })
  return { steps, bal, dd, net: bal - start }
}

export function RiskGuide({ balance, cent }: { balance: number | null; cent: boolean }) {
  const [rr, setRr] = useState(2)
  const [risk, setRisk] = useState('1')
  const [start, setStart] = useState('1000')
  const [wins, setWins] = useState<boolean[]>([true, false, false, true, false, false, true, false, true, false])

  const riskValue = Number(risk.replace(',', '.'))
  const riskPct = riskValue > 0 && riskValue <= 100 ? riskValue : 0
  const startValue = Number(start.replace(',', '.'))
  const ok = startValue > 0 && riskPct > 0
  const results = RATIOS.map((n) => ({ n, r: simulate(riskPct, n, ok ? startValue : 0, wins) }))
  const current = results.find((x) => x.n === rr)!.r
  const winCount = wins.filter(Boolean).length
  const setCount = (n: number) => setWins(Array.from({ length: 10 }, (_, i) => Math.floor(((i + 1) * n) / 10) > Math.floor((i * n) / 10)))

  return (
    <details className="cs2-details rg">
      <summary>
        <span>Risk menejment</span>
        <small>1:1 dan 1:10 gacha, 10 bitimlik sinov va narx kalkulyatori</small>
      </summary>
      <div className="cs2-body">
        <div className="cfx-label">Risk : foyda nisbati</div>
        <div className="rg-ratios">
          {RATIOS.map((n) => (
            <button key={n} type="button" className={n === rr ? 'active' : ''} onClick={() => setRr(n)}>1:{n}</button>
          ))}
        </div>
        <label className="cfx-field"><span>Har bitimdagi risk, % (balansdan)</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} /></label>
        <div className="rg-about">
          <p>1 : {rr} — {fmt(riskPct)}% xavfga qo‘yib, {fmt(riskPct * rr)}% foyda maqsad qilinadi. Zararsiz bo‘lish uchun kamida <b>{fmt(breakeven(rr))}%</b> bitim foydali bo‘lishi kerak (spred bilan ko‘proq). TP qancha uzoq bo‘lsa, unga narx shuncha kam yetadi.</p>
        </div>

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
              <thead><tr><th>Nisbat</th><th>Kerakli g‘alaba</th><th>Yakuniy</th><th>Natija</th></tr></thead>
              <tbody>
                {results.map(({ n, r }) => (
                  <tr key={n} className={n === rr ? 'active' : ''} onClick={() => setRr(n)}>
                    <td>1 : {n}</td>
                    <td>{fmt(breakeven(n))}%</td>
                    <td>${fmt(r.bal)}</td>
                    <td className={r.net >= 0 ? 'up' : 'down'}>{signed(r.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="cfx-hint">Tanlangan 1 : {rr} da eng katta pasayish {fmt(current.dd)}%.</p>
            <details className="rg-steps">
              <summary>1 : {rr} bitimma-bitim ko‘rish</summary>
              <table className="rg-table">
                <tbody>
                  {current.steps.map((s, i) => (
                    <tr key={i}><td>{i + 1}-bitim</td><td className={s.win ? 'up' : 'down'}>{signed(s.pnl)}</td><td>${fmt(s.bal)}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
            <p className="cfx-hint">
              Bu faraziy sinov, prognoz emas. Unda hamma nisbatga bir xil natija berilgan, aslida TP qancha uzoq bo‘lsa, unga shuncha kam yetiladi. Spred va komissiya hisobga olinmagan.
            </p>
          </>
        ) : <p className="cfx-hint">Balans va riskni kiriting.</p>}

        <PriceCalc balance={balance} cent={cent} riskPct={riskPct} />
      </div>
    </details>
  )
}
