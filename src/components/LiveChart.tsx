import { useEffect, useRef, useState } from 'react'
import { getPositionChart, type ChartTheme, type Mt5ChartData } from '../backend'

// Ilova ichidagi jonli grafik: hisobdagi terminalning real M1 shamlari, o'zi yangilanib turadi.
// Ranglar treyder tanlagan MT5 ko'rinishida; tanlanmagan bo'lsa ilovaning kunduzgi/tungi rejimiga qarab.
// (Surish/zoomli avvalgi variant: arxiv/LiveChart-interaktiv.tsx.txt)

interface Props {
  accountId: string
  ticket: number
}

type Bar = { ts: number; o: number; h: number; l: number; c: number }

const BARS = 50
const AXIS_W = 60
const AXIS_H = 18
const HEAD_H = 36

function digitsFor(price: number): number {
  const v = Math.abs(price)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

const pad2 = (n: number) => String(n).padStart(2, '0')
function fmtTime(ts: number): string {
  const d = new Date(ts * 1000)
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}

function toBars(rows: number[][]): Bar[] {
  return rows
    .map((r) => { const [ts, o, h, l, c] = r.map(Number); return { ts, o, h, l, c } })
    .filter((b) => [b.ts, b.o, b.h, b.l, b.c].every(Number.isFinite))
    .slice(-BARS)
}

function isLight(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 128
}

function paletteFor(theme: ChartTheme | null | undefined) {
  const appLight = document.documentElement.getAttribute('data-theme') === 'light'
  const candle: ChartTheme = theme ?? { bg: appLight ? '#ffffff' : '#000000', up: '#2f86f6', upBody: '#2f86f6', down: '#ef4a41', downBody: '#ef4a41' }
  const light = isLight(candle.bg)
  return {
    ...candle,
    grid: light ? '#d3d8df' : '#2b3038',
    text: light ? '#3d444e' : '#aab2bd',
    strong: light ? '#0f0f0f' : '#eef1f5',
    bid: light ? '#6b7482' : '#7f8a99',
    gain: light ? '#00873c' : '#1fd07a',
    sl: light ? '#d71e2d' : '#ff3b4e',
    tp: light ? '#008c3c' : '#00c853',
  }
}

export function LiveChart({ accountId, ticket }: Props) {
  const [data, setData] = useState<Mt5ChartData | null>(null)
  const [error, setError] = useState('')
  const [closed, setClosed] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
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
        drawChart(canvas, wrap, cur, dispRef.current)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="mtc">
      <div className="mtc-wrap" ref={wrapRef}>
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
}

function drawChart(canvas: HTMLCanvasElement, wrap: HTMLDivElement, data: Mt5ChartData, disp: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = wrap.clientWidth
  const H = wrap.clientHeight
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }
  const color = paletteFor(data.theme)
  const pos = data.position
  const rows = toBars(data.candles || [])
  // Oxirgi sham hozirgi narx bilan birga harakatlanadi.
  const last = rows[rows.length - 1]
  if (last) rows[rows.length - 1] = { ...last, c: disp, h: Math.max(last.h, disp), l: Math.min(last.l, disp) }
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

  let mn = Infinity
  let mx = -Infinity
  const ext = (v: number) => { if (v) { mn = Math.min(mn, v); mx = Math.max(mx, v) } }
  rows.forEach((r) => { ext(r.l); ext(r.h) })
  ext(entry); ext(sl); ext(tp); ext(disp)
  if (!(mx > mn)) { mx = (mx > 0 ? mx : 1) * 1.001; mn = mx * 0.998 }
  const pad = (mx - mn) * 0.08
  mn -= pad; mx += pad
  const Y = (v: number) => plotH - ((v - mn) / (mx - mn)) * (plotH - HEAD_H)
  const slot = plotW / BARS
  const X = (i: number) => plotW - slot * (rows.length - i) + slot / 2
  const body = Math.max(3, Math.floor(slot * 0.68))

  ctx.textBaseline = 'middle'
  const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, dash: number[] = [], width = 1) => {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.setLineDash(dash)
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    ctx.setLineDash([])
  }

  ctx.font = '10px system-ui, sans-serif'
  for (let i = 0; i <= 5; i++) {
    const price = mn + ((mx - mn) * i) / 5
    const y = Math.round(Y(price)) + 0.5
    line(0, y, plotW, y, color.grid, [1, 3])
    ctx.fillStyle = color.text
    ctx.fillText(fmt(price), plotW + 5, Math.max(6, y))
  }
  const every = Math.max(1, Math.round(80 / slot))
  rows.forEach((r, i) => {
    if ((rows.length - 1 - i) % every !== 0) return
    const x = Math.round(X(i)) + 0.5
    line(x, HEAD_H, x, plotH, color.grid, [1, 3])
    const label = fmtTime(r.ts)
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
    const edge = up ? color.up : color.down
    ctx.fillStyle = edge
    ctx.fillRect(x, Y(r.h), 1, Math.max(1, Y(r.l) - Y(r.h)))
    const left = x - Math.floor(body / 2)
    const yT = Math.round(Y(Math.max(r.o, r.c)))
    const h = Math.max(1, Math.round(Y(Math.min(r.o, r.c))) - yT)
    ctx.fillRect(left, yT, body, h)
    // Ichi boshqa rangda bo'lgan shamlar (yashil-qora, oq-qora ko'rinishlar).
    const fill = up ? color.upBody : color.downBody
    if (fill !== edge && h > 2) { ctx.fillStyle = fill; ctx.fillRect(left + 1, yT + 1, body - 2, h - 2) }
  })

  // O'ng o'q va chap yorliqlar bir-birini yopib qo'ymaydi.
  const spread = (taken: number[], want: number) => {
    let y = Math.max(HEAD_H + 8, Math.min(plotH - 9, want))
    for (let i = 0; i < 4; i++) {
      const hit = taken.find((t) => Math.abs(t - y) < 17)
      if (hit === undefined) break
      y = hit + (y >= hit ? 17 : -17)
    }
    taken.push(y)
    return y
  }
  const right: number[] = []
  const left: number[] = []
  const tag = (v: number, bg: string, fg = '#ffffff') => {
    const y = spread(right, Y(v))
    ctx.fillStyle = bg
    ctx.fillRect(plotW + 1, y - 8, AXIS_W - 1, 16)
    ctx.fillStyle = fg
    ctx.font = '600 10px system-ui, sans-serif'
    ctx.fillText(fmt(v), plotW + 5, y)
  }
  const level = (v: number, stroke: string, label: string, dash: number[], width: number) => {
    if (!v) return
    const y = Math.round(Y(v)) + 0.5
    line(0, y, plotW, y, stroke, dash, width)
    ctx.font = '700 11px system-ui, sans-serif'
    const tw = ctx.measureText(label).width + 10
    const ly = spread(left, y)
    ctx.fillStyle = stroke
    ctx.fillRect(3, ly - 8, tw, 16)
    ctx.fillStyle = isLight(stroke) ? '#000000' : '#ffffff'
    ctx.fillText(label, 8, ly)
    tag(v, stroke, isLight(stroke) ? '#000000' : '#ffffff')
  }
  level(sl, color.sl, `SL ${fmt(sl)}`, [7, 4], 1.5)
  level(tp, color.tp, `TP ${fmt(tp)}`, [7, 4], 1.5)
  level(entry, color.strong, `${isBuy ? 'BUY' : 'SELL'} ${pos.volume}`, [8, 3, 2, 3], 1)
  const bidY = Math.round(Y(disp)) + 0.5
  line(0, bidY, plotW, bidY, color.bid)
  tag(disp, color.bid)

  const profit = Number(pos.profit) || 0
  ctx.fillStyle = color.strong
  ctx.font = '700 12px system-ui, sans-serif'
  const title = `${pos.symbol}, M1`
  ctx.fillText(title, 6, 11)
  const titleW = ctx.measureText(title).width
  ctx.fillStyle = profit >= 0 ? color.gain : color.sl
  ctx.fillText(`${profit >= 0 ? '+' : '−'}${Math.abs(profit).toFixed(2)}`, 14 + titleW, 11)
  // Jonli belgisi
  ctx.font = '600 10px system-ui, sans-serif'
  ctx.fillStyle = color.text
  const live = 'jonli'
  const lw = ctx.measureText(live).width
  ctx.fillText(live, W - lw - 6, 11)
  ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(Date.now() / 600))
  ctx.fillStyle = color.tp
  ctx.beginPath(); ctx.arc(W - lw - 13, 11, 3, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = 1
  // SL / TP qatori — qo'yilmagan bo'lsa ham ko'rinib turadi.
  ctx.font = '700 11px system-ui, sans-serif'
  const slText = sl ? `SL ${fmt(sl)}` : 'SL qo‘yilmagan'
  ctx.fillStyle = sl ? color.sl : color.text
  ctx.fillText(slText, 6, 26)
  ctx.fillStyle = tp ? color.tp : color.text
  ctx.fillText(tp ? `TP ${fmt(tp)}` : 'TP qo‘yilmagan', 18 + ctx.measureText(slText).width, 26)
}
