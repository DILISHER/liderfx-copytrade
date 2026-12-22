import { useEffect, useState } from 'react'
import { getReadOnlyMarket } from '../backend'

const SYMBOLS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'XAUUSD']

export interface LiveQuote { symbol: string; price: number }
interface Item { symbol: string; price: number; change: number | null; tag: string }

const format = (v: number) => (v >= 1000 ? v.toFixed(2) : v >= 20 ? v.toFixed(3) : v.toFixed(5))

// Lenta: ochiq pozitsiyalar narxi MT5 dan jonli keladi; qolganlari server narx manbasidan
// (valyuta juftliklari kunlik ma'lumot kursi, oltin joriy narx).
export function QuoteTicker({ live }: { live: LiveQuote[] }) {
  const [market, setMarket] = useState<Item[]>([])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const results = await Promise.allSettled(SYMBOLS.map(async (symbol) => {
        const data = await getReadOnlyMarket('forex', symbol)
        const metal = symbol.startsWith('XAU')
        return { symbol, price: Number(data.price), change: metal ? null : Number(data.changePct24h), tag: metal ? 'joriy' : 'kunlik' }
      }))
      if (cancelled) return
      setMarket(results.flatMap((r) => (r.status === 'fulfilled' && Number.isFinite(r.value.price) ? [r.value] : [])))
    }
    void load()
    const timer = window.setInterval(() => { void load() }, 60000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [])

  const seen = new Map<string, Item>()
  for (const q of live) seen.set(q.symbol, { ...q, change: null, tag: 'MT5' })
  for (const q of market) if (![...seen.keys()].some((s) => s.startsWith(q.symbol))) seen.set(q.symbol, q)
  const items = [...seen.values()]
  if (!items.length) return null

  const row = (copy: number) => items.map((q) => (
    <span className="tick" key={`${copy}-${q.symbol}`} aria-hidden={copy === 1}>
      <b>{q.symbol}</b>
      <span key={q.price} className="tick-price">{format(q.price)}</span>
      {q.change != null && <i className={q.change >= 0 ? 'up' : 'down'}>{q.change >= 0 ? '+' : '−'}{Math.abs(q.change).toFixed(2)}%</i>}
      <small>{q.tag}</small>
    </span>
  ))

  return (
    <div className="ticker" aria-label="Kotirovkalar">
      <div className="ticker-track" style={{ animationDuration: `${items.length * 5}s` }}>{row(0)}{row(1)}</div>
    </div>
  )
}
