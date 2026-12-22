import { useEffect, useState } from 'react'
import { loadQuotes, type Quote } from '../quotes'

const format = (v: number) => (v >= 1000
  ? v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  : v >= 20 ? v.toFixed(2) : v.toFixed(4))

export function QuoteTicker() {
  const [items, setItems] = useState<Quote[]>([])

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    const load = async () => {
      const next = document.hidden ? null : await loadQuotes()
      if (cancelled) return
      if (next) setItems(next)
      timer = window.setTimeout(() => { void load() }, 5000)
    }
    void load()
    return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
  }, [])

  if (!items.length) return null

  const row = (copy: number) => items.map((q) => (
    <span className="tick" key={`${copy}-${q.symbol}`} aria-hidden={copy === 1}>
      {q.symbol} <span key={q.price} className="tick-price">{format(q.price)}</span>
      {q.up != null && <i className={q.up ? 'up' : 'down'}>{q.up ? '▲' : '▼'}</i>}
    </span>
  ))

  return (
    <div className="ticker" aria-label="Kotirovkalar">
      <div className="ticker-track" style={{ animationDuration: `${items.length * 3.5}s` }}>{row(0)}{row(1)}</div>
    </div>
  )
}
