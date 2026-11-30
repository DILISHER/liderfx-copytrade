import type { DnaMetric } from '../utils/analytics'

const SHORT = ['Barqaror', 'Xavf', 'Faollik', 'Daromad', 'Kenglik']

export function DnaRadar({ metrics, color = '#4a9eff' }: { metrics: DnaMetric[]; color?: string }) {
  const cx = 82
  const cy = 78
  const r = 52
  const point = (i: number, ratio: number) => {
    const angle = ((-90 + i * (360 / metrics.length)) * Math.PI) / 180
    return `${(cx + Math.cos(angle) * r * ratio).toFixed(1)},${(cy + Math.sin(angle) * r * ratio).toFixed(1)}`
  }
  const ring = (ratio: number) => metrics.map((_, i) => point(i, ratio)).join(' ')
  const data = metrics.map((m, i) => point(i, Math.max(0.05, m.score / 100))).join(' ')

  return (
    <svg viewBox="0 0 164 156" className="dna-radar" aria-label="Trader DNA diagrammasi">
      {[0.25, 0.5, 0.75, 1].map((n) => (
        <polygon key={n} points={ring(n)} fill="none" stroke="var(--border)" strokeWidth="1" />
      ))}
      {metrics.map((_, i) => {
        const [x, y] = point(i, 1).split(',')
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />
      })}
      <polygon points={data} fill={color} fillOpacity="0.22" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {metrics.map((m, i) => {
        const [x, y] = point(i, Math.max(0.05, m.score / 100)).split(',')
        return <circle key={i} cx={x} cy={y} r="2.6" fill={color} />
      })}
      {metrics.map((_, i) => {
        const angle = ((-90 + i * (360 / metrics.length)) * Math.PI) / 180
        const x = cx + Math.cos(angle) * (r + 13)
        const y = cy + Math.sin(angle) * (r + 13)
        return (
          <text key={i} x={x} y={y} fill="var(--muted)" fontSize="7.5" textAnchor="middle" dominantBaseline="middle">
            {SHORT[i]}
          </text>
        )
      })}
    </svg>
  )
}
