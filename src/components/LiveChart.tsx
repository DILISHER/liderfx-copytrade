import { useEffect, useRef, useState } from 'react'
import { getPositionChart, type Mt5ChartData } from '../backend'

interface Props {
  accountId: string
  ticket: number
}

function digitsFor(price: number): number {
  const v = Math.abs(price)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

function fmtTime(ts: number): string {
  const d = new Date(ts * 1000)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

// Ilova ichidagi jonli grafik: bitim simvolining real M1 shamlaridan, har 3 soniyada yangilanadi.
// Narx pulsatsiyasi rAF bilan silliq interpolatsiya qilinadi (MT5dagidek harakat).
export function LiveChart({ accountId, ticket }: Props) {
  const [data, setData] = useState<Mt5ChartData | null>(null)
  const [error, setError] = useState('')
  const [closed, setClosed] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const priceRef = useRef<HTMLSpanElement | null>(null)
  const dataRef = useRef<Mt5ChartData | null>(null)
  const dispRef = useRef(0)
  const targetRef = useRef(0)

  // Har 3 soniyada: yangi narx + shamlar
  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setInterval> | null = null
    const load = async () => {
      try {
        const fresh = await getPositionChart(accountId, ticket)
        if (cancelled) return
        dataRef.current = fresh
        setData(fresh)
        setError('')
        const cur = Number(fresh.position.price_current) || Number(fresh.position.price_open) || 0
        if (dispRef.current === 0) dispRef.current = cur
        targetRef.current = cur
      } catch (e) {
        if (cancelled) return
        const err = e as Error & { closed?: boolean }
        if (err.closed) {
          setClosed(true)
          if (timer) clearInterval(timer)
        } else {
          setError(err.message || 'Grafik yangilanmadi')
        }
      }
    }
    void load()
    timer = setInterval(() => { void load() }, 3000)
    return () => { cancelled = true; if (timer) clearInterval(timer) }
  }, [accountId, ticket])

  // Canvas o'lchami (devicePixelRatio bilan tiniq)
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const resize = () => {
      const w = wrap.clientWidth
      const h = 300
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    ro?.observe(wrap)
    window.addEventListener('resize', resize)
    return () => { ro?.disconnect(); window.removeEventListener('resize', resize) }
  }, [])

  // Animatsiya: har kadrda chizish + narxni silliq o'tkazish
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const canvas = canvasRef.current
      const cur = dataRef.current
      if (canvas && cur) {
        const target = targetRef.current
        dispRef.current += (target - dispRef.current) * 0.12
        if (Math.abs(target - dispRef.current) < 1e-12) dispRef.current = target
        drawChart(canvas, cur, dispRef.current)
        if (priceRef.current) {
          const d = digitsFor(Number(cur.position.price_open) || target)
          priceRef.current.textContent = dispRef.current.toFixed(d)
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const pos = data?.position
  const candles = data?.candles ?? []
  const last = candles[candles.length - 1]
  const digits = pos ? digitsFor(Number(pos.price_open) || 0) : 5
  const profit = pos ? Number(pos.profit) || 0 : 0
  const isBuy = pos ? Number(pos.type) === 0 : true

  return (
    <div className="live-chart">
      <div className="live-chart-head">
        <div>
          <strong>{pos ? `${pos.symbol} ${isBuy ? 'BUY' : 'SELL'} ${pos.volume} lot` : 'Grafik yuklanmoqda…'}</strong>
          <small>
            {last
              ? `M1 · O ${Number(last[1]).toFixed(digits)} H ${Number(last[2]).toFixed(digits)} L ${Number(last[3]).toFixed(digits)} C ${Number(last[4]).toFixed(digits)}`
              : 'M1'}
          </small>
        </div>
        <div className="live-chart-price">
          <span className="live-chart-cur" ref={priceRef}>{pos ? '' : '—'}</span>
          {pos && <span className={profit >= 0 ? 'up' : 'down'}>{profit >= 0 ? '+' : ''}{profit.toFixed(2)}</span>}
        </div>
      </div>
      <div className="live-chart-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} />
        {!data && !error && <div className="live-chart-msg">Grafik yuklanmoqda…</div>}
        {error && <div className="live-chart-msg">{error}</div>}
        {closed && <div className="live-chart-closed">✅ Bitim yopildi</div>}
      </div>
      {data && candles.length < 2 && !closed && (
        <small className="live-chart-hint">Shamlar hali kelmadi — agent yangilanganini tekshiring (LiderFX-ornatish.bat)</small>
      )}
    </div>
  )
}

function drawChart(canvas: HTMLCanvasElement, data: Mt5ChartData, disp: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = canvas.width / dpr
  const H = canvas.height / dpr
  const pos = data.position
  const rows = (data.candles || [])
    .slice(-42)
    .map((r) => ({ ts: Number(r[0]), o: Number(r[1]), h: Number(r[2]), l: Number(r[3]), c: Number(r[4]) }))
    .filter((r) => [r.ts, r.o, r.h, r.l, r.c].every(Number.isFinite))
  const entry = Number(pos.price_open) || 0
  const sl = Number(pos.sl) || 0
  const tp = Number(pos.tp) || 0
  const digits = digitsFor(entry)
  const fmt = (v: number) => v.toFixed(digits)
  const isBuy = Number(pos.type) === 0
  const inProfit = isBuy ? disp >= entry : disp <= entry

  ctx.save()
  ctx.scale(dpr, dpr)
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, W, H)

  const x0 = 6
  const x1 = W - 66
  const y0 = 8
  const y1 = H - 24
  const plotW = x1 - x0
  const plotH = y1 - y0

  let mn = Infinity
  let mx = -Infinity
  const ext = (v: number) => { if (v < mn) mn = v; if (v > mx) mx = v }
  rows.forEach((r) => { ext(r.l); ext(r.h) })
  if (entry) ext(entry)
  if (sl) ext(sl)
  if (tp) ext(tp)
  ext(disp)
  if (!(mx > mn)) { mx += 1; mn -= 1 }
  const pad = (mx - mn) * 0.14
  mn -= pad; mx += pad
  const Y = (v: number) => Math.round(y1 - ((v - mn) / (mx - mn)) * plotH)
  const slot = rows.length ? plotW / rows.length : plotW
  const bodyW = Math.max(3, Math.min(20, Math.round(slot * 0.62)))
  const X = (i: number) => Math.round(x0 + slot * i + slot / 2)

  ctx.font = '11px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= 6; i++) {
    const price = mn + ((mx - mn) * i) / 6
    const y = Y(price)
    ctx.strokeStyle = '#262626'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
    ctx.fillStyle = '#bebebe'
    ctx.fillText(fmt(price), x1 + 5, y)
  }
  const step = Math.max(1, Math.ceil(rows.length / 5) || 1)
  rows.forEach((r, i) => {
    if (i % step !== 0) return
    const x = X(i)
    ctx.strokeStyle = '#262626'
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke()
    ctx.fillStyle = '#969696'
    const label = fmtTime(r.ts)
    const tw = ctx.measureText(label).width
    ctx.fillText(label, Math.max(4, Math.min(x - tw / 2, x1 - tw - 4)), y1 + 12)
  })
  ctx.strokeStyle = '#2e2e2e'
  ctx.beginPath(); ctx.rect(x0, y0, plotW, plotH); ctx.stroke()

  rows.forEach((r, i) => {
    const up = r.c >= r.o
    const cx = X(i)
    const body = up ? '#00c853' : '#e53935'
    const edge = up ? '#00e676' : '#ff5252'
    ctx.strokeStyle = edge
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(cx, Y(r.h)); ctx.lineTo(cx, Y(r.l)); ctx.stroke()
    const yT = Y(Math.max(r.o, r.c))
    const yB = Y(Math.min(r.o, r.c))
    ctx.fillStyle = body
    ctx.fillRect(cx - bodyW / 2, yT, bodyW, Math.max(2, yB - yT + 1))
    ctx.strokeStyle = edge
    ctx.strokeRect(cx - bodyW / 2 + 0.5, yT + 0.5, bodyW - 1, Math.max(2, yB - yT + 1) - 1)
  })

  const dashed = (v: number, color: string) => {
    if (!v) return
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.setLineDash([6, 4])
    const y = Y(v)
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
    ctx.setLineDash([])
  }
  const tag = (v: number, bg: string, fg: string) => {
    if (!v) return
    const y = Y(v)
    const ty = Math.max(y0 + 1, Math.min(y1 - 19, y - 9))
    ctx.fillStyle = bg
    ctx.fillRect(x1 + 2, ty, W - x1 - 5, 18)
    ctx.fillStyle = fg
    ctx.font = '700 11px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(fmt(v), (x1 + W) / 2, ty + 9)
    ctx.textAlign = 'left'
    ctx.font = '11px system-ui, sans-serif'
  }
  dashed(tp, '#00c853')
  dashed(sl, '#ff1744')
  dashed(entry, '#ffffff')
  tag(tp, '#00c853', '#ffffff')
  tag(sl, '#ff1744', '#ffffff')
  tag(entry, '#e8e8e8', '#000000')
  const curColor = inProfit ? '#00e676' : '#ff5252'
  dashed(disp, curColor)
  tag(disp, inProfit ? '#00c853' : '#e53935', '#ffffff')

  const lx = rows.length ? X(rows.length - 1) : x1 - 10
  ctx.fillStyle = curColor
  ctx.beginPath()
  ctx.arc(lx, Y(disp), 4 + 1.5 * Math.sin(Date.now() / 280), 0, 7)
  ctx.fill()
  ctx.restore()
}
