interface Props {
  values: number[]
  positive?: boolean
  height?: number
  fill?: boolean
  id?: string
}

export function Sparkline({ values, positive = true, height = 44, fill = true, id = 'spark' }: Props) {
  const w = 220
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w
    const y = height - 4 - ((v - min) / span) * (height - 8)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  // +24% matn bilan grafikni moslashtirish: rang faqat haqiqiy trend + kutilgan yo'nalishga mos bo'lsa.
  const trendUp = values[values.length - 1] >= values[0]
  const color = positive && trendUp ? 'var(--up)' : 'var(--down)'
  const gid = `grad-${id}`

  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="spark" style={{ height }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <polygon className="spark-fill" points={`0,${height} ${pts.join(' ')} ${w},${height}`} fill={`url(#${gid})`} />}
      <polyline className="spark-line" pathLength={1} points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
