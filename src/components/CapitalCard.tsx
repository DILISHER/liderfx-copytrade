import { useState } from 'react'
import { useHideBalance } from '../hooks/useHideBalance'
import { useCountUp } from '../hooks/useCountUp'
import { money } from '../utils/format'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { Sparkline } from './Sparkline'

const PERIODS = [
  { id: '1k', label: '1 kun', days: 1 },
  { id: '7k', label: '7 kun', days: 7 },
  { id: '21k', label: '21 kun', days: 21 },
  { id: '30k', label: '30 kun', days: 30 },
  { id: '6o', label: '6 oy', days: 182 },
  { id: '1y', label: '1 yil', days: 365 },
]

export interface ClosedPoint { time: number; profit: number }

// Kapital = hisoblar equity yig'indisi. Davr o'zgarishi va grafik yopilgan bitimlardan hisoblanadi
// (pul kiritish/yechish hisobga olinmaydi).
export function CapitalCard({ equity, balance, free, trades, loading, updating = false }: {
  equity: number | null
  balance: number | null
  free: number | null
  trades: ClosedPoint[]
  loading: boolean
  updating?: boolean
}) {
  const [period, setPeriod] = useState('30k')
  const shown = useCountUp(equity ?? 0)
  const [hidden, toggleHidden] = useHideBalance()

  const days = PERIODS.find((p) => p.id === period)!.days
  const since = Date.now() - days * 86400000
  const inPeriod = trades.filter((t) => t.time >= since).sort((a, b) => a.time - b.time)
  const change = inPeriod.reduce((sum, t) => sum + t.profit, 0)
  const startBalance = (balance ?? 0) - change
  const percent = startBalance > 0 ? (change / startBalance) * 100 : null
  let running = startBalance
  const curve = [startBalance, ...inPeriod.map((t) => (running += t.profit))]
  if (curve.length === 1) curve.push(startBalance)
  const up = change >= 0

  return (
    <section className="panel cap-card">
      <div className="label-sm">Umumiy kapital<InfoTip term="equity" />{updating && <em className="cap-updating">yangilanmoqda…</em>}
        <button type="button" className="eye-btn" aria-pressed={hidden} aria-label={hidden ? 'Balansni ko‘rsatish' : 'Balansni yashirish'} onClick={toggleHidden}><Icon name={hidden ? 'eyeOff' : 'eye'} size={17} /></button>
      </div>
      <div className="cap-value">{loading ? '…' : equity == null ? '—' : hidden ? '••••••' : `$${money(shown, 2)}`}</div>
      {equity != null && free != null && (
        <div className="cap-free">Bo‘sh marja<InfoTip term="freemargin" /> <b>{hidden ? '••••' : `$${money(free, 2)}`}</b></div>
      )}
      {equity != null && (
        <div className={`cap-change ${up ? 'up' : 'down'}`}>
          {up ? '▲ +' : '▼ −'}{hidden ? '••••' : `$${money(Math.abs(change), 2)}`}
          {percent != null && ` (${up ? '+' : '−'}${Math.abs(percent).toFixed(2)}%)`}
          <small> · {PERIODS.find((p) => p.id === period)!.label}</small>
        </div>
      )}
      {equity != null && (inPeriod.length
        ? <Sparkline key={period} values={curve} positive={up} id="capital" height={110} />
        : <p className="label-sm cap-empty">Bu davrda yopilgan bitim yo‘q.</p>)}
      <div className="cap-periods">
        {PERIODS.map((p) => (
          <button key={p.id} type="button" className={p.id === period ? 'on' : ''} aria-pressed={p.id === period} onClick={() => setPeriod(p.id)}>{p.label}</button>
        ))}
      </div>
      <p className="cap-note">Grafik yopilgan bitimlar bo‘yicha; pul kiritish va yechish hisobga olinmaydi.</p>
    </section>
  )
}
