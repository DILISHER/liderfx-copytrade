import { useState } from 'react'

// Balans va leverage bilan nechta lot ochish mumkinligi (garov bo'yicha).
// Narxlar avtomatik olinmaydi — foydalanuvchi terminaldagi narxni yozadi.

const PAIRS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'XAUUSD'] as const
const LEVERAGES = [50, 100, 200, 500, 1000, 2000]

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const toNum = (s: string) => Number(s.replace(',', '.'))

export function LotCalc({ deposit, onDeposit, cent }: { deposit: string; onDeposit: (v: string) => void; cent: boolean }) {
  const [symbol, setSymbol] = useState<string>('EURUSD')
  const [leverage, setLeverage] = useState(100)
  const [price, setPrice] = useState('')
  const [lotInput, setLotInput] = useState('')

  const gold = symbol === 'XAUUSD'
  const usdBase = symbol.startsWith('USD')
  const contract = (gold ? 100 : 100000) * (cent ? 0.01 : 1)
  const pipSize = gold ? 0.1 : symbol.endsWith('JPY') ? 0.01 : 0.0001
  const balance = toNum(deposit)
  const p = toNum(price)
  // 1.00 lot uchun kerakli garov, USD.
  const margin = usdBase ? contract / leverage : p > 0 ? (contract * p) / leverage : NaN
  const maxLot = balance > 0 && margin > 0 ? Math.floor((balance / margin) * 100 + 1e-6) / 100 : NaN
  const lot = toNum(lotInput)
  const need = lot > 0 && margin > 0 ? margin * lot : NaN
  const pipValue = lot > 0 && (!usdBase || p > 0) ? (contract * pipSize * lot) / (usdBase ? p : 1) : NaN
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
        <label className="cfx-field">
          <span>Juftlik</span>
          <select value={symbol} onChange={(e) => { setSymbol(e.target.value); setPrice('') }}>
            {PAIRS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="cfx-field"><span>Hozirgi narx</span><input inputMode="decimal" placeholder="terminaldan" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      </div>

      {maxLot >= 0 ? (
        <>
          <div className="stats-strip">
            <div><small>Eng ko‘p lot</small><strong>{maxLot.toFixed(2)}</strong></div>
            <div><small>Kerakli garov</small><strong>{need >= 0 ? `$${fmt(need)}` : '—'}</strong></div>
            <div><small>1 pip</small><strong>{pipValue >= 0 ? `$${fmt(pipValue)}` : '—'}</strong></div>
          </div>
          {need >= 0 && (
            <p className={enough ? 'cfx-hint' : 'mt5-error'}>
              {enough
                ? `${fmt(lot)} lot ochiladi.${pipValue > 0 ? ` Narx taxminan ${fmt((balance - need) / pipValue)} pips teskari yursa, bo‘sh mablag‘ tugaydi.` : ''}`
                : `Balans ${fmt(lot)} lotga yetmaydi.`}
            </p>
          )}
          <p className="cfx-hint">Eng ko‘p lot — tavsiya emas, garov bo‘yicha chegara. Shuncha ochsangiz, kichik teskari harakat hisobni yopishi mumkin.{cent ? ' Cent hisob bo‘yicha hisoblandi.' : ''}</p>
        </>
      ) : <p className="cfx-hint">{usdBase ? 'Balansni yozing.' : 'Balans va hozirgi narxni yozing.'}</p>}
    </>
  )
}
