import { useEffect, useState } from 'react'
import { getReadOnlyMarket } from '../backend'

// Jonli kotirovka lentasi (Asosiy ekran tepasida). Narxlar backend /api/market dan.
// Hech bir narx kelmasa, lenta umuman ko'rsatilmaydi (soxta narx yo'q).
const SYMBOLS = ['EURUSD', 'GBPUSD', 'XAUUSD', 'USDJPY', 'US30']
type Quote = { symbol: string; price: number; change: number | null }
let memo: Quote[] = []

const pretty = (s: string) => (s.length === 6 ? `${s.slice(0, 3)}/${s.slice(3)}` : s)
const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 1 : n >= 100 ? 2 : 4 })

export function Ticker() {
  const [quotes, setQuotes] = useState<Quote[]>(memo)
  useEffect(() => {
    let cancelled = false
    Promise.all(SYMBOLS.map(async (symbol) => {
      try {
        const d = await getReadOnlyMarket('forex', symbol)
        return d.price != null && Number.isFinite(Number(d.price)) ? { symbol, price: Number(d.price), change: d.changePct24h != null ? Number(d.changePct24h) : null } : null
      } catch { return null }
    })).then((rows) => {
      const ok = rows.filter((r): r is Quote => r != null)
      if (!cancelled && ok.length) { memo = ok; setQuotes(ok) }
    })
    return () => { cancelled = true }
  }, [])
  if (!quotes.length) return null
  const items = [...quotes, ...quotes]
  return (
    <div className="ticker" aria-label="Kotirovkalar">
      <div className="ticker-track">
        {items.map((q, i) => (
          <span key={i}>
            {pretty(q.symbol)} {fmt(q.price)}{' '}
            {q.change != null && <b className={q.change >= 0 ? 'up' : 'down'}>{q.change >= 0 ? '▲' : '▼'}</b>}
          </span>
        ))}
      </div>
    </div>
  )
}
