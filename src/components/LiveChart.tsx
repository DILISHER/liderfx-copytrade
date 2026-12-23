import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getPositionChart, type Mt5ChartData } from '../backend'

// Ilova ichidagi grafik, MT5 mobil ko'rinishida: hisobdagi terminalning real M1 shamlari.
// Barmoq bilan surish, ikki barmoq (yoki g'ildirak) bilan kattalashtirish, kursor (kesishma) va to'liq ekran.

interface Props {
  accountId: string
  ticket: number
}

type Bar = { ts: number; o: number; h: number; l: number; c: number }
type View = { count: number; offset: number; tf: number; cross: { x: number; y: number } | null }

const TIMEFRAMES = [1, 5, 15]
const AXIS_W = 58
const AXIS_H = 18
const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']

function digitsFor(price: number): number {
  const v = Math.abs(price)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

const pad2 = (n: number) => String(n).padStart(2, '0')
function fmtTime(ts: number, withDate: boolean): string {
  const d = new Date(ts * 1000)
  const time = `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
  return withDate ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${time}` : time
}

// M1 shamlarni M5/M15 ga yig'ish.
function toBars(rows: number[][], tf: number): Bar[] {
  const out: Bar[] = []
  for (const r of rows) {
    const [ts, o, h, l, c] = r.map(Number)
    if (![ts, o, h, l, c].every(Number.isFinite)) continue
    const start = Math.floor(ts / (tf * 60)) * tf * 60
    const last = out[out.length - 1]
    if (last && last.ts === start) { last.h = Math.max(last.h, h); last.l = Math.min(last.l, l); last.c = c }
    else out.push({ ts: start, o, h, l, c })
  }
  return out
}

export function LiveChart({ accountId, ticket }: Props) {
  const [data, setData] = useState<Mt5ChartData | null>(null)
  const [error, setError] = useState('')
  const [closed, setClosed] = useState(false)
  const [tf, setTf] = useState(1)
  const [crossOn, setCrossOn] = useState(false)
  const [full, setFull] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const dataRef = useRef<Mt5ChartData | null>(null)
  const viewRef = useRef<View>({ count: 45, offset: 0, tf: 1, cross: null })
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

  // Chizish: har kadrda, narx silliq siljiydi.
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const canvas = canvasRef.current
      const wrap = wrapRef.current
      const cur = dataRef.current
      if (canvas && wrap && cur) {
        dispRef.current += (targetRef.current - dispRef.current) * 0.12
        if (Math.abs(targetRef.current - dispRef.current) < 1e-9) dispRef.current = targetRef.current
        drawChart(canvas, wrap, cur, dispRef.current, viewRef.current)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const zoom = (factor: number) => {
    const v = viewRef.current
    v.count = Math.max(15, Math.min(180, v.count * factor))
  }

  // Barmoq / sichqoncha: surish, kattalashtirish, kesishma.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const points = new Map<number, { x: number; y: number }>()
    let pinch = 0
    const local = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const spread = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    const down = (e: PointerEvent) => {
      points.set(e.pointerId, local(e))
      canvas.setPointerCapture?.(e.pointerId)
      if (points.size === 2) pinch = spread()
      else if (viewRef.current.cross) viewRef.current.cross = local(e)
    }
    const move = (e: PointerEvent) => {
      const prev = points.get(e.pointerId)
      if (!prev) return
      const next = local(e)
      points.set(e.pointerId, next)
      const v = viewRef.current
      if (points.size === 2) {
        const now = spread()
        if (now > 0 && pinch > 0) zoom(pinch / now)
        pinch = now
      } else if (v.cross) {
        v.cross = next
      } else {
        const slot = (canvas.clientWidth - AXIS_W) / v.count
        v.offset = Math.max(0, v.offset + (next.x - prev.x) / slot)
      }
    }
    const up = (e: PointerEvent) => { points.delete(e.pointerId) }
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 0.89) }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
    }
    // To‘liq ekranga o‘tganda canvas qayta yaratiladi — tinglovchilar ham qayta ulanadi.
  }, [full])

  const pickTf = (next: number) => { setTf(next); viewRef.current.tf = next; viewRef.current.offset = 0 }
  const toggleCross = () => {
    const wrap = wrapRef.current
    viewRef.current.cross = crossOn || !wrap ? null : { x: (wrap.clientWidth - AXIS_W) / 2, y: wrap.clientHeight / 2 }
    setCrossOn(!crossOn)
  }

  const chart = (
    <div className={`mtc ${full ? 'full' : ''}`}>
      <div className="mtc-bar">
        {TIMEFRAMES.map((t) => <button key={t} type="button" className={tf === t ? 'active' : ''} onClick={() => pickTf(t)}>M{t}</button>)}
        <span />
        <button type="button" className={crossOn ? 'active' : ''} aria-label="Kesishma" aria-pressed={crossOn} onClick={toggleCross}>✛</button>
        <button type="button" aria-label="Kichraytirish" onClick={() => zoom(1.25)}>−</button>
        <button type="button" aria-label="Kattalashtirish" onClick={() => zoom(0.8)}>+</button>
        <button type="button" aria-label="Oxirgi shamga" onClick={() => { viewRef.current.offset = 0 }}>⇥</button>
        <button type="button" aria-label={full ? 'Yopish' : 'To‘liq ekran'} onClick={() => setFull(!full)}>{full ? '✕' : '⛶'}</button>
      </div>
      <div className={`mtc-wrap ${crossOn ? 'cross' : ''}`} ref={wrapRef}>
        <canvas ref={canvasRef} />
        {!data && !error && <div className="live-chart-msg">Grafik yuklanmoqda…</div>}
        {error && <div className="live-chart-msg">{error}</div>}
        {closed && <div className="live-chart-closed">✅ Bitim yopildi</div>}
      </div>
      {data && data.candles.length < 2 && !closed && (
        <small className="live-chart-hint">Shamlar hali kelmadi — bitim endi ochilgan bo‘lishi mumkin, biroz kuting</small>
      )}
    </div>
  )
  // Karta animatsiyasi ichida `position: fixed` ishlamaydi, shu sabab to‘liq ekran body ga chiqariladi.
  return full ? createPortal(chart, document.body) : chart
}

function drawChart(canvas: HTMLCanvasElement, wrap: HTMLDivElement, data: Mt5ChartData, disp: number, view: View) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = wrap.clientWidth
  const H = wrap.clientHeight
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }
  const dark = document.documentElement.getAttribute('data-theme') !== 'light'
  const color = {
    bg: dark ? '#000000' : '#ffffff', grid: dark ? '#2b3038' : '#d3d8df', text: dark ? '#aab2bd' : '#4a525c',
    strong: dark ? '#e8ecf2' : '#111111', up: '#2f86f6', down: '#ef4a41', entry: '#22b573', stop: '#ef4a41', bid: dark ? '#7f8a99' : '#8a94a3',
  }
  const pos = data.position
  const all = toBars(data.candles || [], view.tf)
  const count = Math.round(view.count)
  view.offset = Math.min(view.offset, Math.max(0, all.length - 5))
  const end = all.length - Math.round(view.offset)
  const rows = all.slice(Math.max(0, end - count), end)
  const entry = Number(pos.price_open) || 0
  const sl = Number(pos.sl) || 0
  const tp = Number(pos.tp) || 0
  const digits = digitsFor(entry)
  const fmt = (v: number) => v.toFixed(digits)
  const isBuy = Number(pos.type) === 0

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = color.bg
  ctx.fillRect(0, 0, W, H)
  const plotW = W - AXIS_W
  const plotH = H - AXIS_H
  const top = 36

  let mn = Infinity
  let mx = -Infinity
  const ext = (v: number) => { if (v) { mn = Math.min(mn, v); mx = Math.max(mx, v) } }
  rows.forEach((r) => { ext(r.l); ext(r.h) })
  ext(entry); ext(sl); ext(tp)
  if (!view.offset) ext(disp)
  if (!(mx > mn)) { mx = (mx > 0 ? mx : 1) * 1.001; mn = mx * 0.998 }
  const pad = (mx - mn) * 0.06
  mn -= pad; mx += pad
  const Y = (v: number) => plotH - ((v - mn) / (mx - mn)) * (plotH - top)
  const slot = plotW / count
  const X = (i: number) => plotW - slot * (rows.length - i) + slot / 2
  const body = Math.max(1, Math.floor(slot * 0.68))

  ctx.font = '10px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, dash: number[] = []) => {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.setLineDash(dash)
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    ctx.setLineDash([])
  }

  for (let i = 0; i <= 6; i++) {
    const price = mn + ((mx - mn) * i) / 6
    const y = Math.round(Y(price)) + 0.5
    line(0, y, plotW, y, color.grid, [1, 3])
    ctx.fillStyle = color.text
    ctx.fillText(fmt(price), plotW + 5, Math.max(6, y))
  }
  const every = Math.max(1, Math.round(90 / slot))
  rows.forEach((r, i) => {
    if ((rows.length - 1 - i) % every !== 0) return
    const x = Math.round(X(i)) + 0.5
    line(x, 0, x, plotH, color.grid, [1, 3])
    const label = fmtTime(r.ts, i < every)
    const tw = ctx.measureText(label).width
    ctx.fillStyle = color.text
    ctx.fillText(label, Math.max(2, Math.min(x - tw / 2, plotW - tw - 2)), plotH + 10)
  })
  line(plotW + 0.5, 0, plotW + 0.5, plotH, color.text)
  line(0, plotH + 0.5, plotW, plotH + 0.5, color.text)

  rows.forEach((r, i) => {
    const up = r.c >= r.o
    const x = Math.round(X(i))
    if (x < 0) return
    ctx.fillStyle = up ? color.up : color.down
    ctx.fillRect(x, Y(r.h), 1, Math.max(1, Y(r.l) - Y(r.h)))
    const yT = Y(Math.max(r.o, r.c))
    ctx.fillRect(x - Math.floor(body / 2), yT, body, Math.max(1, Y(Math.min(r.o, r.c)) - yT))
  })

  const tag = (v: number, bg: string, fg = '#ffffff') => {
    const y = Math.max(8, Math.min(plotH - 8, Y(v)))
    ctx.fillStyle = bg
    ctx.fillRect(plotW + 1, y - 8, AXIS_W - 1, 16)
    ctx.fillStyle = fg
    ctx.fillText(fmt(v), plotW + 5, y)
  }
  const level = (v: number, stroke: string, label: string, dash: number[]) => {
    if (!v) return
    const y = Math.round(Y(v)) + 0.5
    line(0, y, plotW, y, stroke, dash)
    ctx.fillStyle = stroke
    ctx.fillText(label, 4, y - 7)
    tag(v, stroke)
  }
  level(entry, color.entry, `${isBuy ? 'BUY' : 'SELL'} ${pos.volume}`, [8, 3, 2, 3])
  level(sl, color.stop, 'SL', [6, 4])
  level(tp, color.stop, 'TP', [6, 4])
  const bidY = Math.round(Y(disp)) + 0.5
  if (bidY > 0 && bidY < plotH) line(0, bidY, plotW, bidY, color.bid)
  tag(disp, color.bid)

  const at = view.cross ? Math.max(0, Math.min(rows.length - 1, Math.round((view.cross.x - X(0)) / slot))) : rows.length - 1
  const bar = rows[at]
  if (view.cross && bar) {
    const x = Math.round(X(at)) + 0.5
    const y = Math.max(top, Math.min(plotH, view.cross.y))
    line(x, 0, x, plotH, color.strong)
    line(0, y, plotW, y, color.strong)
    tag(mn + ((plotH - y) / (plotH - top)) * (mx - mn), color.strong, color.bg)
    const label = fmtTime(bar.ts, true)
    const tw = ctx.measureText(label).width + 8
    const tx = Math.max(0, Math.min(plotW - tw, x - tw / 2))
    ctx.fillStyle = color.strong
    ctx.fillRect(tx, plotH + 2, tw, 15)
    ctx.fillStyle = color.bg
    ctx.fillText(label, tx + 4, plotH + 10)
  }

  const profit = Number(pos.profit) || 0
  ctx.fillStyle = color.strong
  ctx.font = '700 12px system-ui, sans-serif'
  const title = `${pos.symbol}, M${view.tf}`
  ctx.fillText(title, 6, 11)
  const titleW = ctx.measureText(title).width
  ctx.fillStyle = profit >= 0 ? color.up : color.down
  ctx.fillText(`${profit >= 0 ? '+' : '−'}${Math.abs(profit).toFixed(2)}`, 14 + titleW, 11)
  if (bar) {
    ctx.font = '10px system-ui, sans-serif'
    ctx.fillStyle = color.text
    ctx.fillText(`O ${fmt(bar.o)}  H ${fmt(bar.h)}  L ${fmt(bar.l)}  C ${fmt(bar.c)}`, 6, 25)
  }
}
