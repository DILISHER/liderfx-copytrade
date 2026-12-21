import { useEffect, useMemo, useRef, useState } from 'react'

// CopyFX kapital grafigi: ko'k chiziq, ostida gradient, oxirida yonib-o'chadigan nuqta.
// Har safar ma'lumot o'zgarganda chiziq qaytadan "chiziladi".
export function EquityChart({ values, height = 120, id = 'eq' }: { values: number[]; height?: number; id?: string }) {
  const w = 300
  const { line, area, last } = useMemo(() => {
    const v = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0]
    const min = Math.min(...v)
    const max = Math.max(...v)
    const span = max - min || 1
    const pts = v.map((y, i) => [(i / (v.length - 1)) * w, height - 10 - ((y - min) / span) * (height - 24)] as const)
    const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
    return { line: d, area: `${d} L${w} ${height} L0 ${height} Z`, last: pts[pts.length - 1] }
  }, [values, height])

  const [k, setK] = useState(0)
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } setK((x) => x + 1) }, [line])

  return (
    <svg key={k} className="eq-chart" viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity=".28" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="eq-grid">
        <line x1="0" x2={w} y1={height * 0.25} y2={height * 0.25} />
        <line x1="0" x2={w} y1={height * 0.52} y2={height * 0.52} />
        <line x1="0" x2={w} y1={height * 0.78} y2={height * 0.78} />
      </g>
      <path className="eq-area" d={area} fill={`url(#${id}-g)`} />
      <path className="eq-line" d={line} pathLength={1} />
      <circle className="eq-dot" cx={last[0]} cy={last[1]} r="4" />
    </svg>
  )
}

export const PERIODS = [
  { id: '1K', label: '1K', days: 1 },
  { id: '1H', label: '1H', days: 7 },
  { id: '1O', label: '1O', days: 30 },
  { id: '1Y', label: '1Y', days: 365 },
  { id: 'max', label: 'Max', days: 0 },
] as const
export type PeriodId = typeof PERIODS[number]['id']

export function PeriodSeg({ value, onChange }: { value: PeriodId; onChange: (p: PeriodId) => void }) {
  return (
    <div className="seg seg-sm" role="tablist" aria-label="Davr">
      {PERIODS.map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={value === p.id} className={value === p.id ? 'active' : ''} onClick={() => onChange(p.id)}>
          {p.label}
        </button>
      ))}
    </div>
  )
}
