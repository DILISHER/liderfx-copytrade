import { useState } from 'react'
import { PriceCalc } from './PriceCalc'

// "Risk menejment" paneli: balansga qarab ochiladigan lot va narx bo'yicha kalkulyator.

const BALANCES = [50, 100, 200, 500, 1000, 2000, 5000, 10000]

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const toNum = (s: string) => Number(s.replace(',', '.'))

export function RiskGuide({ balance, cent }: { balance: number | null; cent: boolean }) {
  const [deposit, setDeposit] = useState(balance != null && balance > 0 ? String(Math.round(balance * 100) / 100) : '1000')
  const [risk, setRisk] = useState('1')
  const [stop, setStop] = useState('30')

  const depositValue = toNum(deposit)
  const riskValue = toNum(risk)
  const riskPct = riskValue > 0 && riskValue <= 100 ? riskValue : 0
  const stopPips = toNum(stop)
  // EURUSD, GBPUSD, AUDUSD, NZDUSD va XAUUSD: 1.00 lotda 1 pip = $10 (cent hisobda $0.10).
  const pipPerLot = cent ? 0.1 : 10
  const ready = depositValue > 0 && riskPct > 0 && stopPips > 0
  const lotFor = (bal: number) => Math.floor(((bal * riskPct) / 100 / (stopPips * pipPerLot)) * 100 + 1e-6) / 100
  const lot = ready ? lotFor(depositValue) : 0
  const rows = [...new Set([...BALANCES, ...(depositValue > 0 ? [depositValue] : [])])].sort((a, b) => a - b)

  return (
    <details className="cs2-details rg">
      <summary>
        <span>Risk menejment</span>
        <small>Balansga mos lot va narx kalkulyatori</small>
      </summary>
      <div className="cs2-body">
        <div className="cfx-grid">
          <label className="cfx-field"><span>Balans, $</span><input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></label>
          <label className="cfx-field"><span>Har bitimdagi risk, %</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} /></label>
          <label className="cfx-field"><span>Stop Loss, pips</span><input inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} /></label>
        </div>

        {ready ? (
          <>
            <div className="stats-strip">
              <div><small>Ochiladigan lot</small><strong>{lot >= 0.01 ? lot.toFixed(2) : '—'}</strong></div>
              <div><small>SL urilsa</small><strong className="down">{lot >= 0.01 ? `−$${fmt(lot * stopPips * pipPerLot)}` : '—'}</strong></div>
              <div><small>Risk limiti</small><strong>${fmt((depositValue * riskPct) / 100)}</strong></div>
            </div>
            {lot < 0.01 && <p className="mt5-error">Eng kichik lot (0.01) ham bu riskdan katta. Stop Loss ni yaqinlashtiring yoki bitim ochmang.</p>}
            <table className="rg-table">
              <thead><tr><th>Balans</th><th>Lot</th><th>SL urilsa</th></tr></thead>
              <tbody>
                {rows.map((b) => {
                  const l = lotFor(b)
                  return (
                    <tr key={b} className={b === depositValue ? 'active' : ''} onClick={() => setDeposit(String(b))}>
                      <td>${fmt(b)}</td>
                      <td>{l >= 0.01 ? l.toFixed(2) : 'ochilmaydi'}</td>
                      <td className="down">{l >= 0.01 ? `−$${fmt(l * stopPips * pipPerLot)}` : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="cfx-hint">
              EURUSD, GBPUSD, AUDUSD, NZDUSD va XAUUSD uchun{cent ? ' (cent hisob)' : ''}. Boshqa juftliklarni pastdagi narx kalkulyatorida hisoblang. Oltinda 1 pip = 0.10$ narx o‘zgarishi.
            </p>
          </>
        ) : <p className="cfx-hint">Balans, risk va Stop Loss ni yozing.</p>}

        <PriceCalc cent={cent} riskPct={riskPct} deposit={depositValue} />
      </div>
    </details>
  )
}
