import { useEffect, useState } from 'react'
import { API_BASE, getBackendSession, normalizeBalance, waitForBackendSession } from '../backend'
import { money } from '../utils/format'

interface Win {
  id: string
  trader: string
  demo: boolean
  symbol: string
  buy: boolean
  entry: number
  exit: number
  percent: number | null
  tpHit: boolean
  closedAt: number
  copiers?: { name: string; profit: number | null; currency: string | null }[]
}

function Copiers({ list }: { list: NonNullable<Win['copiers']> }) {
  return (
    <div className="win-copiers">
      <small>{list.length ? `${list.length} kishi nusxalagan` : 'Hech kim nusxalamagan'}</small>
      {list.map((c, i) => {
        const value = c.profit == null ? null : normalizeBalance(c.profit, c.currency)
        return (
          <span key={i}>
            {c.name}{' '}
            {value == null
              ? <em>ochiq</em>
              : <b className={value >= 0 ? 'up' : 'down'}>{value >= 0 ? '+' : '−'}${money(Math.abs(value), 2)}</b>}
          </span>
        )
      })}
    </div>
  )
}

const px = (v: number) => String(Number(v.toFixed(5)))
const time = (ms: number) => new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

async function loadWins(): Promise<Win[]> {
  if (!getBackendSession()) await waitForBackendSession(8000)
  const session = getBackendSession()
  if (!session) throw new Error('Telegram Mini App ichida oching')
  const response = await fetch(`${API_BASE}/api/wins`, { headers: { Authorization: `Bearer ${session}` } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error('Lenta hozircha ochilmadi')
  return data.wins
}

export function WinsFeed() {
  const [wins, setWins] = useState<Win[] | null>(null)
  const [error, setError] = useState('')
  const [limit, setLimit] = useState(20)

  useEffect(() => {
    let cancelled = false
    const load = () => loadWins()
      .then((list) => { if (!cancelled) { setWins(list); setError('') } })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Xato') })
    void load()
    const id = window.setInterval(() => { if (!document.hidden) void load() }, 15000)
    return () => { cancelled = true; window.clearInterval(id) }
  }, [])

  return (
    <div className="screen">
      <p className="cfx-sub">Treyderlarning TP ga tegib yoki foydada yopilgan bitimlari. Zarar bilan yopilganlari bu lentada ko‘rinmaydi.</p>
      {error && <p className="mt5-error">{error}</p>}
      {!wins && !error && <div className="dash-skeleton" style={{ height: 120 }} />}
      {wins?.length === 0 && <div className="dash-empty"><strong>Hali bitim yo‘q</strong><p>Foydali yopilgan bitimlar shu yerda chiqadi.</p></div>}
      {wins?.slice(0, limit).map((w) => (
        <div className="tcard win" key={w.id}>
          <div className="tcard-main">
            <span className={`pos-side ${w.buy ? 'buy' : 'sell'}`}>{w.buy ? 'BUY' : 'SELL'}</span>
            <div className="tcard-id">
              <strong>{w.symbol}{w.demo && <em className="tcard-role">Demo</em>}</strong>
              <small>{w.trader} · {time(w.closedAt)}</small>
              <small>{px(w.entry)} → {px(w.exit)}</small>
            </div>
            <div className="tcard-pnl">
              {w.percent != null && <strong className="up">+{w.percent.toFixed(2)}%</strong>}
              <small>{w.tpHit ? 'TP ga tegdi' : 'Foydada yopildi'}</small>
            </div>
          </div>
          <Copiers list={w.copiers ?? []} />
        </div>
      ))}
      {wins && wins.length > limit && <button type="button" className="btn-outline block" onClick={() => setLimit((v) => v + 20)}>Yana ko‘rsatish</button>}
    </div>
  )
}
