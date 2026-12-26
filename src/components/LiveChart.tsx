import { useEffect, useRef, useState } from 'react'
import { brokerShiftSec, drawMt5Chart, moneyAt, timeframeOf, DEFAULT_THEME, type Mt5Row } from '../../shared/mt5-draw.mjs'
import { getPositionChart, type ChartTf, type Mt5ChartData } from '../backend'

// Ilova ichidagi jonli grafik — MT5 mobil ko‘rinishida, hisobdagi terminalning real shamlari.
// Chizmasi Telegram skrinshoti bilan bitta (shared/mt5-draw.mjs); ranglar treyder tanlagan ko‘rinishda.
// (Surish/zoomli avvalgi variant: arxiv/LiveChart-interaktiv.tsx.txt)

interface Props {
  accountId: string
  ticket: number
}

export function LiveChart({ accountId, ticket }: Props) {
  const [data, setData] = useState<Mt5ChartData | null>(null)
  const [error, setError] = useState('')
  const [closed, setClosed] = useState(false)
  const [tf, setTf] = useState<ChartTf>('M5')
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
        const fresh = await getPositionChart(accountId, ticket, tf)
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
  }, [accountId, ticket, tf])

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
      <div className="seg mtc-tf" role="tablist" aria-label="Taymfreym">
        {(['M1', 'M5', 'M15'] as const).map((x) => (
          <button key={x} type="button" role="tab" aria-selected={tf === x} className={tf === x ? 'active' : ''} onClick={() => setTf(x)}>{x}</button>
        ))}
      </div>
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
  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const W = wrap.clientWidth
  const H = wrap.clientHeight
  if (!W || !H) return
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }
  const pos = data.position
  const rows: Mt5Row[] = (data.candles || [])
    .map((r) => { const [ts, o, h, l, c, s] = r.map(Number); return { ts, o, h, l, c, s } })
    .filter((b) => [b.ts, b.o, b.h, b.l, b.c].every(Number.isFinite))
  const side = Number(pos.type) === 0 ? 'BUY' : 'SELL'
  // Grafik bid bo‘yicha; SELL bitimning joriy narxi — ask, undan spred ayriladi.
  const spread = rows[rows.length - 1]?.s || 0
  const scale = W / 1080
  const entry = Number(pos.price_open) || 0
  const money = (level: number) => moneyAt({
    symbol: pos.symbol, side, volume: pos.volume, entry, level: Number(level) || 0,
    current: Number(pos.price_current) || 0, profit: Number(pos.profit) || 0, contract: Number(pos.contract) || 0, currency: data.currency,
  })
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0)
  // O'qdagi vaqt: broker soatidan qurilma (foydalanuvchi) soatiga.
  const broker = rows.length ? brokerShiftSec(rows[rows.length - 1].ts, Date.now(), timeframeOf(rows)) : null
  const tsShift = broker === null ? 0 : -new Date().getTimezoneOffset() * 60 - broker
  drawMt5Chart(ctx, {
    tsShift,
    height: H / scale, rows, symbol: pos.symbol, side, volume: pos.volume,
    entry, sl: Number(pos.sl) || 0, tp: Number(pos.tp) || 0,
    openTime: pos.time, slMoney: money(pos.sl), tpMoney: money(pos.tp), currency: data.currency,
    price: side === 'SELL' ? disp - spread : disp, theme: data.theme ?? DEFAULT_THEME,
  })
}
