import { useState } from 'react'

// Narx bo'yicha kalkulyator: hozirgi narx, kutilayotgan narx va Stop Loss narxidan natija.
// Kurslar avtomatik olinmaydi — foydalanuvchi terminaldagi narxni yozadi.

const PAIRS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'EURJPY', 'GBPJPY', 'EURGBP', 'XAUUSD'] as const

const fmt = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${fmt(Math.abs(v))}`
const toNum = (s: string) => Number(s.replace(',', '.'))

export function PriceCalc({ balance, cent, riskPct, riskUsd, planName }: {
  balance: number | null
  cent: boolean
  riskPct?: number
  riskUsd?: number
  planName: string
}) {
  const [symbol, setSymbol] = useState<string>('EURUSD')
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [entry, setEntry] = useState('')
  const [target, setTarget] = useState('')
  const [stop, setStop] = useState('')
  const [deposit, setDeposit] = useState(balance != null && balance > 0 ? String(Math.round(balance * 100) / 100) : '1000')
  const [lotInput, setLotInput] = useState('')
  const [cross, setCross] = useState('')
  const [isCent, setIsCent] = useState(cent)

  const contract = symbol === 'XAUUSD' ? 100 : 100000
  const pipSize = symbol === 'XAUUSD' ? 0.1 : symbol.endsWith('JPY') ? 0.01 : 0.0001
  const crossPair = symbol === 'EURJPY' || symbol === 'GBPJPY' ? 'USDJPY' : symbol === 'EURGBP' ? 'GBPUSD' : null
  const rate = toNum(cross)
  const e = toNum(entry)
  const t = toNum(target)
  const s = toNum(stop)
  const dir = side === 'buy' ? 1 : -1

  // 1.00 lot uchun `close` narxida yopilgandagi natija, USD.
  const perLot = (close: number) => {
    const inQuote = (close - e) * dir * contract * (isCent ? 0.01 : 1)
    if (symbol.endsWith('USD')) return inQuote
    if (symbol.startsWith('USD')) return inQuote / close
    if (!(rate > 0)) return NaN
    return symbol === 'EURGBP' ? inQuote * rate : inQuote / rate
  }

  const hasStop = e > 0 && s > 0
  const stopWrong = hasStop && (s - e) * dir >= 0
  const lossPerLot = hasStop && !stopWrong ? -perLot(s) : NaN
  const limit = riskUsd ?? (toNum(deposit) * (riskPct ?? 0)) / 100
  const autoLot = lossPerLot > 0 && limit > 0 ? Math.floor((limit / lossPerLot) * 100 + 1e-6) / 100 : NaN
  const lot = lotInput.trim() ? toNum(lotInput) : autoLot
  const result = lot > 0 && e > 0 && t > 0 ? perLot(t) * lot : NaN
  const loss = lot > 0 && lossPerLot > 0 ? lossPerLot * lot : NaN
  const pips = (a: number) => fmt(Math.abs(a - e) / pipSize)

  return (
    <>
      <div className="rg-title">Narx bo‘yicha hisoblash</div>
      <button
        type="button"
        className="link-btn"
        onClick={() => {
          const price = symbol === 'XAUUSD' && e > 0 ? e : 3000
          setSymbol('XAUUSD'); setCross(''); setEntry(String(price))
          setStop(String(Math.round((price - 2 * dir) * 100) / 100))
          setTarget(String(Math.round((price + 10 * dir) * 100) / 100))
        }}
      >
        Oltin 2 / 10 ni to‘ldirish
      </button>
      <div className="seg seg-sm">
        <button type="button" className={side === 'buy' ? 'active' : ''} onClick={() => setSide('buy')}>Sotib olish (BUY)</button>
        <button type="button" className={side === 'sell' ? 'active' : ''} onClick={() => setSide('sell')}>Sotish (SELL)</button>
      </div>
      <div className="cfx-grid">
        <label className="cfx-field">
          <span>Juftlik</span>
          <select value={symbol} onChange={(ev) => { setSymbol(ev.target.value); setEntry(''); setTarget(''); setStop(''); setCross(''); setLotInput('') }}>
            {PAIRS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="cfx-field">
          <span>Hisob turi</span>
          <select value={isCent ? 'cent' : 'std'} onChange={(ev) => setIsCent(ev.target.value === 'cent')}>
            <option value="std">Standart</option>
            <option value="cent">Cent</option>
          </select>
        </label>
        <label className="cfx-field"><span>Hozirgi narx</span><input inputMode="decimal" value={entry} onChange={(ev) => setEntry(ev.target.value)} /></label>
        <label className="cfx-field"><span>Kutilayotgan narx</span><input inputMode="decimal" value={target} onChange={(ev) => setTarget(ev.target.value)} /></label>
        <label className="cfx-field"><span>Stop Loss narxi</span><input inputMode="decimal" value={stop} onChange={(ev) => setStop(ev.target.value)} /></label>
        <label className="cfx-field"><span>Lot</span><input inputMode="decimal" value={lotInput} onChange={(ev) => setLotInput(ev.target.value)} placeholder={autoLot >= 0.01 ? `avto: ${autoLot.toFixed(2)}` : 'avto'} /></label>
        <label className="cfx-field"><span>Balans, $</span><input inputMode="decimal" value={deposit} onChange={(ev) => setDeposit(ev.target.value)} /></label>
        {crossPair && (
          <label className="cfx-field"><span>{crossPair} narxi</span><input inputMode="decimal" value={cross} onChange={(ev) => setCross(ev.target.value)} /></label>
        )}
      </div>
      <p className="cfx-hint">Lot bo‘sh qolsa, “{planName}” usuli riskidan ({riskUsd != null ? `$${fmt(riskUsd)}` : `${riskPct}%`}) va Stop Loss dan hisoblanadi.</p>

      {stopWrong && <p className="mt5-error">{side === 'buy' ? 'BUY da Stop Loss hozirgi narxdan past' : 'SELL da Stop Loss hozirgi narxdan yuqori'} bo‘lishi kerak.</p>}
      {!lotInput.trim() && autoLot < 0.01 && <p className="mt5-error">Eng kichik lot (0.01) ham bu usul riskidan katta. Stop Loss ni yaqinlashtiring yoki bu bitimni ochmang.</p>}

      {Number.isFinite(result) ? (
        <>
          <div className="stats-strip">
            <div><small>Lot</small><strong>{fmt(lot)}</strong></div>
            <div><small>Kutilgan natija</small><strong className={result >= 0 ? 'up' : 'down'}>{signed(result)}</strong></div>
            <div><small>SL urilsa</small><strong className="down">{Number.isFinite(loss) ? signed(-loss) : '—'}</strong></div>
          </div>
          <p className="cfx-hint">
            Masofa: maqsadgacha {pips(t)} pips{Number.isFinite(loss) ? `, SL gacha ${pips(s)} pips, risk : foyda 1 : ${fmt(Math.max(0, result) / loss)}` : ''}.
            {result < 0 ? ' Kutilayotgan narx yo‘nalishga teskari.' : ''} Spred, komissiya va svop hisobga olinmagan.
          </p>
        </>
      ) : <p className="cfx-hint">Hozirgi va kutilayotgan narxni yozing{crossPair && !(rate > 0) ? `, ${crossPair} narxini ham` : ''}. Lot yoki Stop Loss ham kerak.</p>}
    </>
  )
}
