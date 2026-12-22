import { DNA_AXES } from '../utils/dna'

export function DnaRadar({ trader, you, color = '#4a9eff' }: { trader: number[]; you?: number[]; color?: string }) {
  const cx = 150
  const cy = 98
  const r = 66
  const point = (i: number, ratio: number) => {
    const angle = ((-90 + i * (360 / DNA_AXES.length)) * Math.PI) / 180
    return [cx + Math.cos(angle) * ratio, cy + Math.sin(angle) * ratio]
  }
  const poly = (ratios: number[]) => ratios.map((v, i) => point(i, r * v).map((n) => n.toFixed(1)).join(',')).join(' ')
  const shape = (scores: number[]) => poly(scores.map((s) => Math.max(0.05, s / 100)))

  return (
    <svg viewBox="0 0 300 196" className="dna-radar" role="img" aria-label="DNA diagrammasi">
      {[0.33, 0.66, 1].map((n) => (
        <polygon key={n} points={poly(DNA_AXES.map(() => n))} fill="none" stroke="var(--border)" strokeWidth="1" />
      ))}
      {DNA_AXES.map((label, i) => {
        const [x, y] = point(i, r)
        const [tx, ty] = point(i, r + 15)
        return (
          <g key={label}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />
            <text x={tx} y={ty} fill="var(--muted)" fontSize="10.5" textAnchor={Math.abs(tx - cx) < 2 ? 'middle' : tx > cx ? 'start' : 'end'} dominantBaseline="middle">{label}</text>
          </g>
        )
      })}
      <polygon points={shape(trader)} fill={color} fillOpacity="0.22" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {you && <polygon points={shape(you)} fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="4 4" strokeLinejoin="round" />}
    </svg>
  )
}
