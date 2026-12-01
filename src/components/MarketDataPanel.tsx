import { useEffect, useState } from 'react'
import { money, pct } from '../utils/format'
import { getReadOnlyMarket, type ReadOnlyMarket } from '../backend'
import type { Trader } from '../types'

export function MarketDataPanel({ trader }: { trader: Trader }) {
  const [items, setItems] = useState<ReadOnlyMarket[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle')

  const supported = trader.exchange !== 'forex'
  const symbols = Array.from(new Set(trader.positions.map((p) => p.symbol))).slice(0, 3)

  useEffect(() => {
    if (!supported || symbols.length === 0) return
    let cancelled = false
    setStatus('loading')

    void Promise.allSettled(symbols.map((s) => getReadOnlyMarket(trader.exchange, s)))
      .then((results) => {
        if (cancelled) return
        const next = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
        setItems(next)
        setStatus(next.length ? 'ok' : 'error')
      })

    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trader.id, trader.exchange])

  if (!supported) return null

  return (
    <div className="dna-card">
      <div className="dna-head">
        <small>Read-only market · real order yo'q</small>
        <div className="dna-type">
          {status === 'loading' ? 'Yuklanmoqda…' : status === 'ok' ? 'LIVE' : status === 'error' ? 'NO DATA' : 'READ-ONLY'}
        </div>
      </div>
      {items.length === 0 ? (
        <p style={{ color: 'var(--muted)', fontSize: 12 }}>
          {status === 'loading' ? 'Narxlar olinmoqda…' : 'Read-only ma\'lumot kelmadi; demo grafik saqlanadi.'}
        </p>
      ) : (
        <div className="dna-list">
          {items.map((m) => (
            <div className="dna-row" key={`${m.exchange}-${m.symbol}`}>
              <div>
                <span>{m.symbol}</span>
                <strong>${money(m.price, 4)}</strong>
              </div>
              <small className={m.changePct24h >= 0 ? 'up' : 'down'}>{pct(m.changePct24h)} · 24h</small>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
