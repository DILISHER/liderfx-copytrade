import { useState } from 'react'

// Balans va leverage bilan nechta lot ochish mumkinligi (taxminiy).
// Juftlik va narx so‘ralmaydi: 1.00 lot = $100 000, 1 pip = $10 deb olinadi. Oltin uchun yaramaydi.

const LEVERAGES = [50, 100, 200, 500, 1000, 2000]

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const toNum = (s: string) => Number(s.replace(',', '.'))

export function LotCalc({ deposit, onDeposit, cent }: { deposit: string; onDeposit: (v: string) => void; cent: boolean }) {
  const [leverage, setLeverage] = useState(100)
  const [lotInput, setLotInput] = useState('')

  const scale = cent ? 0.01 : 1
  const balance = toNum(deposit)
  const margin = (100000 * scale) / leverage
  const maxLot = balance > 0 ? Math.floor((balance / margin) * 100 + 1e-6) / 100 : NaN
  const lot = toNum(lotInput)
  const need = lot > 0 ? margin * lot : NaN
  const pipValue = lot > 0 ? 10 * scale * lot : NaN
  const enough = need <= balance

  return (
    <>
      <div className="rg-title">Qancha lot ocha olaman?</div>
      <div className="cfx-grid">
        <label className="cfx-field"><span>Balans, $</span><input inputMode="decimal" value={deposit} onChange={(e) => onDeposit(e.target.value)} /></label>
        <label className="cfx-field">
          <span>Leverage</span>
          <select value={leverage} onChange={(e) => setLeverage(Number(e.target.value))}>
            {LEVERAGES.map((l) => <option key={l} value={l}>1:{l}</option>)}
          </select>
        </label>
        <label className="cfx-field"><span>Lot</span><input inputMode="decimal" placeholder="0.10" value={lotInput} onChange={(e) => setLotInput(e.target.value)} /></label>
      </div>

      {maxLot >= 0 ? (
        <>
          <div className="stats-strip">
            <div><small>Eng ko‘p lot</small><strong>≈ {maxLot.toFixed(2)}</strong></div>
            <div><small>Kerakli garov</small><strong>{need >= 0 ? `≈ $${fmt(need)}` : '—'}</strong></div>
            <div><small>1 pip</small><strong>{pipValue >= 0 ? `≈ $${fmt(pipValue)}` : '—'}</strong></div>
          </div>
          {need >= 0 && (
            <p className={enough ? 'cfx-hint' : 'mt5-error'}>
              {enough
                ? `${fmt(lot)} lot ochiladi. Narx taxminan ${fmt((balance - need) / pipValue)} pips teskari yursa, bo‘sh mablag‘ tugaydi.`
                : `Balans ${fmt(lot)} lotga yetmaydi.`}
            </p>
          )}
          <p className="cfx-hint">Taxminiy, valyuta juftliklari uchun. EURUSD va GBPUSD da haqiqiy chegara pastroq, oltinda (XAUUSD) esa ancha past bo‘ladi. Eng ko‘p lot tavsiya emas: shuncha ochsangiz, kichik teskari harakat hisobni yopishi mumkin.{cent ? ' Cent hisob bo‘yicha hisoblandi.' : ''}</p>
        </>
      ) : <p className="cfx-hint">Balansni yozing.</p>}
    </>
  )
}
