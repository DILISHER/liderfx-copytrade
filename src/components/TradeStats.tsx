import type { CSSProperties } from 'react'
import { money } from '../utils/format'

// Statistika sahifasi bloklari: simvollar, bitim ochilish vaqti, bitimlar soni va lot.
export type StatTrade = { symbol: string; pnl: number; volume: number; openedAt: number | null }

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4', '#ec4899', '#94a3b8']
const DAY_SHORT = ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Ya']
const DAY_FULL = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba']
const PARTS = [
  { label: 'Tun', range: '00:00–06:00', icon: '🌙' },
  { label: 'Ertalab', range: '06:00–12:00', icon: '🌅' },
  { label: 'Kunduzi', range: '12:00–18:00', icon: '☀️' },
  { label: 'Kechqurun', range: '18:00–24:00', icon: '🌆' },
]

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`
const lot = (v: number) => v.toFixed(2)

function SymbolBlock({ trades }: { trades: StatTrade[] }) {
  const map = new Map<string, { count: number; wins: number; pnl: number; lots: number }>()
  for (const t of trades) {
    const cur = map.get(t.symbol) || { count: 0, wins: 0, pnl: 0, lots: 0 }
    cur.count++
    cur.pnl += t.pnl
    cur.lots += t.volume
    if (t.pnl > 0) cur.wins++
    map.set(t.symbol, cur)
  }
  const list = [...map.entries()].sort((a, b) => b[1].count - a[1].count || b[1].pnl - a[1].pnl)
  const top = list.slice(0, 6)
  const rest = list.slice(6).reduce((s, [, v]) => s + v.count, 0)
  const slices = [...top.map(([name, v]) => ({ name, count: v.count })), ...(rest ? [{ name: 'Boshqa', count: rest }] : [])]
  let acc = 0
  const gradient = slices.map((s, i) => {
    const from = (acc / trades.length) * 100
    acc += s.count
    return `${COLORS[i]} ${from}% ${(acc / trades.length) * 100}%`
  }).join(', ')
  const most = list[0]
  const least = list[list.length - 1]

  return (
    <section className="panel">
      <h3 className="cfx-h">Simvol bo‘yicha</h3>
      <div className="st-donut-row">
        <div className="st-donut" style={{ background: `conic-gradient(${gradient})` }} role="img" aria-label="Bitimlar ulushi simvol bo‘yicha">
          <div><b>{trades.length}</b><small>bitim</small></div>
        </div>
        <ul className="st-legend">
          {slices.map((s, i) => (
            <li key={s.name}><i style={{ background: COLORS[i] }} /><span>{s.name}</span><b>{pct(s.count, trades.length)}%</b></li>
          ))}
        </ul>
      </div>

      <div className="st-duo">
        <div><small>Eng ko‘p savdo</small><b>{most[0]}</b><span>{most[1].count} bitim</span></div>
        <div><small>Eng kam savdo</small><b>{least[0]}</b><span>{least[1].count} bitim</span></div>
      </div>

      <div className="st-sym-grid">
        {list.map(([name, v], i) => (
          <article key={name} className={`st-sym ${v.pnl >= 0 ? 'w' : 'l'}`} style={{ '--c': COLORS[Math.min(i, 6)] } as CSSProperties}>
            <header><i />{name}</header>
            <strong className={v.pnl >= 0 ? 'up' : 'down'}>{signed(v.pnl)}</strong>
            <dl>
              <div><dt>Bitim</dt><dd>{v.count}</dd></div>
              <div><dt>G‘alaba</dt><dd>{pct(v.wins, v.count)}%</dd></div>
              <div><dt>Lot</dt><dd>{lot(v.lots)}</dd></div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}

function TimeBlock({ trades }: { trades: StatTrade[] }) {
  const parts = [0, 0, 0, 0]
  const week = [0, 0, 0, 0, 0, 0, 0]
  const grid = DAY_SHORT.map(() => [0, 0, 0, 0])
  let total = 0
  for (const t of trades) {
    if (!t.openedAt) continue
    const d = new Date(t.openedAt)
    const p = Math.floor(d.getHours() / 6)
    const w = (d.getDay() + 6) % 7
    parts[p]++
    week[w]++
    grid[w][p]++
    total++
  }
  if (!total) return null
  const topPart = parts.indexOf(Math.max(...parts))
  const topDay = week.indexOf(Math.max(...week))
  const maxCell = Math.max(1, ...grid.flat())

  return (
    <section className="panel">
      <h3 className="cfx-h">Bitimlar qachon ochiladi</h3>
      <p className="cfx-sub">Eng ko‘p: <b>{DAY_FULL[topDay]}</b> kuni va <b>{PARTS[topPart].label.toLowerCase()}</b> ({PARTS[topPart].range}).</p>

      <div className="st-parts">
        {PARTS.map((p, i) => (
          <div key={p.label} className={i === topPart ? 'top' : ''}>
            <span aria-hidden="true">{p.icon}</span>
            <b>{parts[i]}</b>
            <small>{p.label}</small>
            <em>{pct(parts[i], total)}%</em>
          </div>
        ))}
      </div>

      <div className="st-heat" role="table" aria-label="Hafta kuni va vaqt bo‘yicha ochilgan bitimlar soni">
        <span />
        {PARTS.map((p) => <small key={p.label}>{p.range.replace(/:00/g, '')}</small>)}
        {DAY_SHORT.map((day, w) => [
          <small key={day} className="d">{day}</small>,
          ...grid[w].map((n, p) => (
            <i key={`${day}-${p}`} style={{ '--a': n ? 0.2 + (n / maxCell) * 0.8 : 0 } as CSSProperties} title={`${DAY_FULL[w]}, ${PARTS[p].range}: ${n} bitim`}>{n || ''}</i>
          )),
        ])}
      </div>
    </section>
  )
}

function CountBlock({ trades }: { trades: StatTrade[] }) {
  const days = new Map<string, { at: number; count: number }>()
  for (const t of trades) {
    if (!t.openedAt) continue
    const d = new Date(t.openedAt)
    const key = d.toDateString()
    const cur = days.get(key) || { at: t.openedAt, count: 0 }
    cur.count++
    days.set(key, cur)
  }
  const list = [...days.values()]
  if (!list.length) return null
  const max = list.reduce((a, b) => (b.count > a.count ? b : a))
  const min = list.reduce((a, b) => (b.count < a.count ? b : a))
  const avg = list.reduce((s, d) => s + d.count, 0) / list.length
  const date = (at: number) => { const d = new Date(at); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}` }

  return (
    <section className="panel">
      <h3 className="cfx-h">Kunlik bitimlar soni</h3>
      <div className="st-trio">
        <div><small>Eng ko‘p</small><b>{max.count}</b><span>{date(max.at)}</span></div>
        <div><small>O‘rtacha</small><b>{avg.toFixed(1)}</b><span>{list.length} savdo kuni</span></div>
        <div><small>Eng kam</small><b>{min.count}</b><span>{date(min.at)}</span></div>
      </div>
    </section>
  )
}

function LotBlock({ trades }: { trades: StatTrade[] }) {
  const volumes = trades.map((t) => t.volume).filter((v) => v > 0)
  if (!volumes.length) return null
  const total = volumes.reduce((s, v) => s + v, 0)
  const counts = new Map<string, number>()
  for (const v of volumes) counts.set(lot(v), (counts.get(lot(v)) || 0) + 1)
  const all = [...counts.entries()].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))
  const shown = all.slice(0, 6)
  const rest = all.slice(6).reduce((s, [, n]) => s + n, 0)
  const rows: [string, number][] = [...shown.map(([v, n]) => [`${v} lot`, n] as [string, number]), ...(rest ? [['Boshqa', rest] as [string, number]] : [])]
  const maxN = Math.max(...rows.map(([, n]) => n))

  return (
    <section className="panel">
      <h3 className="cfx-h">Lot hajmi</h3>
      <div className="st-trio">
        <div><small>Eng kichik</small><b>{lot(Math.min(...volumes))}</b><span>lot</span></div>
        <div><small>O‘rtacha</small><b>{lot(total / volumes.length)}</b><span>lot</span></div>
        <div><small>Eng katta</small><b>{lot(Math.max(...volumes))}</b><span>lot</span></div>
      </div>
      <p className="cfx-sub">Jami ochilgan hajm: <b>{lot(total)} lot</b></p>
      {rows.map(([label, n]) => (
        <div className="st-lot" key={label}>
          <span>{label}</span>
          <div><i style={{ width: `${(n / maxN) * 100}%` }} /></div>
          <b>{n} bitim</b>
        </div>
      ))}
    </section>
  )
}

export function TradeStats({ trades }: { trades: StatTrade[] }) {
  return (
    <>
      <SymbolBlock trades={trades} />
      <TimeBlock trades={trades} />
      <CountBlock trades={trades} />
      <LotBlock trades={trades} />
    </>
  )
}
