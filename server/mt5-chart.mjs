// Bitim skrinshoti: MT5 mobil ilovasining ekrani (telefonning yuqori holat satrisiz), PNG.
// Grafik maydoni shared/mt5-draw.mjs da — ilovadagi jonli grafik ham shundan chiziladi.
import { fileURLToPath } from 'node:url'
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { cleanCandleRows } from './bot.mjs'
import { parseChartTheme } from './chart-theme.mjs'
import { chromeColors, DEFAULT_THEME, brokerShiftSec, drawMt5Chart, moneyAt, timeframeOf } from '../shared/mt5-draw.mjs'

// Grafik o'qidagi vaqtni broker soatidan o'quvchi soatiga o'tkazish (soniya).
export function chartTimeShift(rows, tz, nowMs = Date.now()) {
  const broker = rows.length ? brokerShiftSec(rows[rows.length - 1].ts, nowMs, timeframeOf(rows)) : null
  if (broker === null) return 0
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(nowMs)).map((p) => [p.type, Number(p.value)]))
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute)
  return Math.round((local - nowMs) / 900000) * 900 - broker
}

// Har qalinlik alohida nom bilan: tizimdagi boshqa Roboto bilan aralashib ketmasin.
for (const [file, family] of [['Roboto-Regular.ttf', 'LfxRegular'], ['Roboto-Bold.ttf', 'LfxBold']]) {
  GlobalFonts.registerFromPath(fileURLToPath(new URL(`./fonts/${file}`, import.meta.url)), family)
}
const fontOf = (size, weight) => `${size}px ${weight >= 600 ? 'LfxBold' : 'LfxRegular'}`

const W = 1080
const TOOLBAR_H = 142
const CHART_H = 1783
const NAV_H = 241
const H = TOOLBAR_H + CHART_H + NAV_H

function line(ctx, points, stroke, width = 6) {
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
}

function dot(ctx, x, y, r, fill) {
  ctx.fillStyle = fill
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
}

// Yarmi qizil, yarmi ko'k shakl (soat va savdo tugmalari).
function halves(ctx, cx, path) {
  for (const [from, color] of [[0, '#d9544d'], [cx, '#2f86eb']]) {
    ctx.save()
    ctx.beginPath(); ctx.rect(from, 0, from ? W - cx : cx, TOOLBAR_H); ctx.clip()
    ctx.fillStyle = color
    ctx.strokeStyle = color
    path()
    ctx.restore()
  }
}

function drawToolbar(ctx, color, tfName) {
  const y = 64
  for (const dy of [-14, 0, 14]) line(ctx, [[33, y + dy], [77, y + dy]], color.icon)
  // Kursor
  for (const [a, b] of [[[409, y], [425, y]], [[447, y], [463, y]], [[436, y - 27], [436, y - 11]], [[436, y + 11], [436, y + 27]]]) line(ctx, [a, b], color.icon, 5)
  dot(ctx, 436, y, 4, color.icon)
  // Indikatorlar
  line(ctx, [[551, y + 8], [604, y - 12]], color.icon, 5)
  ctx.beginPath(); ctx.moveTo(556, y + 23); ctx.bezierCurveTo(560, y - 40, 580, y - 20, 578, y); ctx.bezierCurveTo(576, y + 22, 594, y + 30, 601, y - 24)
  ctx.strokeStyle = color.icon; ctx.lineWidth = 5; ctx.stroke()
  ctx.font = fontOf(44, 700); ctx.textAlign = 'center'; ctx.fillStyle = color.icon
  ctx.fillText(tfName, 722, y + 16)
  halves(ctx, 865, () => { ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(865, y, 22, 0, Math.PI * 2); ctx.stroke() })
  line(ctx, [[865, y - 11], [865, y + 2], [873, y + 8]], color.icon, 5)
  halves(ctx, 1008, () => { ctx.beginPath(); ctx.roundRect(980, y - 20, 56, 40, 6); ctx.fill() })
  ctx.fillStyle = color.icon
  ctx.beginPath(); ctx.roundRect(995, y - 7, 26, 15, 7); ctx.fill()
  ctx.textAlign = 'left'
}

function drawNav(ctx, color) {
  const top = TOOLBAR_H + CHART_H
  const y = top + 85
  const items = [
    [121, 'Котировки', (x, c) => {
      line(ctx, [[x - 12, y + 18], [x - 12, y - 16]], c, 6); line(ctx, [[x - 22, y - 6], [x - 12, y - 17], [x - 2, y - 6]], c, 6)
      line(ctx, [[x + 12, y - 16], [x + 12, y + 18]], c, 6); line(ctx, [[x + 2, y + 8], [x + 12, y + 19], [x + 22, y + 8]], c, 6)
    }],
    [331, 'Чарты', (x, c) => {
      ctx.strokeStyle = c; ctx.lineWidth = 6
      for (const [dx, t, h] of [[-13, -13, 32], [13, -18, 38]]) {
        ctx.strokeRect(x + dx - 7, y + t, 14, h)
        line(ctx, [[x + dx, y + t - 10], [x + dx, y + t - 2]], c, 5); line(ctx, [[x + dx, y + t + h + 2], [x + dx, y + t + h + 9]], c, 5)
      }
    }],
    [539, 'Торговля', (x, c) => {
      const p = [[x - 20, y + 14], [x - 5, y - 6], [x + 6, y + 4], [x + 20, y - 17]]
      line(ctx, p, c, 6); p.forEach(([a, b]) => dot(ctx, a, b, 8, c))
    }],
    [749, 'История', (x, c) => {
      ctx.strokeStyle = c; ctx.lineWidth = 6
      ctx.beginPath(); ctx.arc(x, y, 24, -Math.PI * 0.82, Math.PI * 0.98); ctx.stroke()
      line(ctx, [[x - 26, y - 23], [x - 23, y - 9], [x - 10, y - 13]], c, 6)
      line(ctx, [[x, y - 12], [x, y + 1], [x + 9, y + 8]], c, 6)
    }],
    [958, 'Сообщения', (x, c) => {
      ctx.strokeStyle = c; ctx.lineWidth = 6
      ctx.beginPath(); ctx.roundRect(x - 29, y - 26, 40, 34, 5); ctx.stroke()
      ctx.beginPath(); ctx.roundRect(x - 8, y - 9, 38, 31, 5); ctx.stroke()
    }],
  ]
  ctx.textAlign = 'center'
  items.forEach(([x, label, icon], i) => {
    const c = i === 1 ? color.active : color.icon
    icon(x, c)
    ctx.font = fontOf(35, 400); ctx.fillStyle = c
    ctx.fillText(label, x, top + 163)
  })
  ctx.textAlign = 'left'
  // Android pastki chizig'i
  ctx.fillStyle = color.light ? '#8a8a8a' : '#5c5c5c'
  ctx.beginPath(); ctx.roundRect(342, H - 9, 396, 6, 3); ctx.fill()
}

export function renderMt5Chart(trade, candles) {
  const rows = cleanCandleRows(candles)
  const entry = Number(trade.entry) || 0
  const price = Number(trade.current) || (rows.length ? rows[rows.length - 1].c : entry)
  if (rows.length < 2 && !(entry > 0) && !(price > 0)) throw new Error('Grafik uchun maʼlumot yetarli emas')
  const theme = parseChartTheme(trade.theme) ?? DEFAULT_THEME
  const color = chromeColors(theme)
  const side = String(trade.side || 'BUY').toUpperCase()
  // MT5 grafigi bid bo'yicha; SELL bitimning joriy narxi — ask, undan spred ayriladi.
  const spread = rows.length ? rows[rows.length - 1].s || 0 : 0

  const money = (level) => moneyAt({
    symbol: trade.symbol, side, volume: Number(trade.volume) || 0, entry, level: Number(level) || 0,
    current: price, profit: Number(trade.profit) || 0, contract: Number(trade.contract) || 0, currency: trade.currency,
  })

  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(0, TOOLBAR_H)
  drawMt5Chart(ctx, {
    height: CHART_H, rows, symbol: trade.symbol, side, volume: Number(trade.volume) || 0,
    entry, sl: trade.sl, tp: trade.tp, price: side === 'SELL' ? price - spread : price, theme, font: fontOf,
    tsShift: chartTimeShift(rows, trade.tz), openTime: trade.openTime, slMoney: money(trade.sl), tpMoney: money(trade.tp), currency: trade.currency,
  })
  ctx.restore()
  drawToolbar(ctx, color, `M${Math.round(timeframeOf(rows) / 60)}`)
  drawNav(ctx, color)
  return canvas.toBuffer('image/png')
}
