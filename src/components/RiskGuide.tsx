import { useState } from 'react'
import { LotCalc } from './LotCalc'
import { PriceCalc } from './PriceCalc'
import { RgNote } from './RgNote'

// "Risk menejment" paneli: 1:1 … 1:10 nisbatlar, 10 bitimlik sinov va narx bo'yicha kalkulyator.

const RATIOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
// 10 bitimlik sinov va avto lot shu riskdan hisoblanadi.
const riskPct = 1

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

export function RiskGuide({ balance, cent, open }: { balance: number | null; cent: boolean; open?: boolean }) {
  const [tab, setTab] = useState<'lot' | 'sim' | 'price'>('lot')
  const [rr, setRr] = useState(2)
  const [start, setStart] = useState('1000')
  const [wins, setWins] = useState<boolean[]>([true, false, false, true, false, false, true, false, true, false])

  const startValue = Number(start.replace(',', '.'))
  const ok = startValue > 0 && riskPct > 0
  const results = RATIOS.map((n) => ({ n, r: simulate(riskPct, n, ok ? startValue : 0, wins) }))
  const current = results.find((x) => x.n === rr)!.r
  const winCount = wins.filter(Boolean).length
  const setCount = (n: number) => setWins(Array.from({ length: 10 }, (_, i) => Math.floor(((i + 1) * n) / 10) > Math.floor((i * n) / 10)))

  return (
    <details className="cs2-details rg rg-risk" open={open}>
      <summary>
        <span>Risk menejment</span>
        <small>Lot, 10 bitimlik sinov, narx</small>
      </summary>
      <div className="cs2-body">
        <div className="rg-tabs" role="tablist">
          {([['lot', 'Lot'], ['sim', 'Sinov'], ['price', 'Narx']] as const).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>

        <div hidden={tab !== 'lot'}>
          <LotCalc deposit={start} onDeposit={setStart} cent={cent} />
        </div>

        <div hidden={tab !== 'sim'}>
          <div className="rg-balance">
            <label className="cfx-field"><span>Boshlang‘ich balans, $</span><input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            {balance != null && balance > 0 && (
              <button type="button" onClick={() => setStart(String(Math.round(balance * 100) / 100))}>Hisobimdan<br />${fmt(balance)}</button>
            )}
          </div>
          <div className="rg-trades">
            {wins.map((w, i) => (
              <button key={i} type="button" className={w ? 'win' : 'loss'} aria-label={`${i + 1}-bitim: ${w ? 'foydali' : 'zararli'}`} onClick={() => setWins(wins.map((x, j) => (j === i ? !x : x)))}>
                {w ? '✓' : '✕'}
              </button>
            ))}
          </div>
          <label className="rg-range">
            <span>Foydali <b>{winCount}/10</b></span>
            <input type="range" min={0} max={10} value={winCount} onChange={(e) => setCount(Number(e.target.value))} />
          </label>

          {ok ? (
            <>
              <div className="rg-rr">
                {results.map(({ n, r }) => (
                  <button key={n} type="button" className={n === rr ? 'active' : ''} aria-pressed={n === rr} onClick={() => setRr(n)}>
                    <b>1:{n}</b>
                    <small className={r.net >= 0 ? 'up' : 'down'}>{signed(r.net)}</small>
                  </button>
                ))}
              </div>
              <div className="stats-strip">
                <div><small>Kerakli g‘alaba</small><strong>{fmt(breakeven(rr))}%</strong></div>
                <div><small>Yakuniy</small><strong>${fmt(current.bal)}</strong></div>
                <div><small>Pasayish</small><strong>{fmt(current.dd)}%</strong></div>
              </div>
              <details className="rg-steps">
                <summary>1:{rr} bitimma-bitim</summary>
                <table className="rg-table">
                  <tbody>
                    {current.steps.map((s, i) => (
                      <tr key={i}><td>{i + 1}-bitim</td><td className={s.win ? 'up' : 'down'}>{signed(s.pnl)}</td><td>${fmt(s.bal)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
              <RgNote>
                1 : {rr} — {fmt(riskPct)}% xavfga qo‘yib, {fmt(riskPct * rr)}% foyda maqsad qilinadi. Zararsiz bo‘lish uchun kamida {fmt(breakeven(rr))}% bitim foydali bo‘lishi kerak (spred bilan ko‘proq). Bitimlarni bosib foydali (✓) yoki zararli (✕) qiling. Bu faraziy sinov, prognoz emas: hamma nisbatga bir xil natija berilgan, aslida TP qancha uzoq bo‘lsa, unga shuncha kam yetiladi. Spred va komissiya hisobga olinmagan.
              </RgNote>
            </>
          ) : <p className="cfx-hint">Balansni kiriting.</p>}
        </div>

        <div hidden={tab !== 'price'}>
          <PriceCalc balance={balance} cent={cent} riskPct={riskPct} />
        </div>
      </div>
    </details>
  )
}
