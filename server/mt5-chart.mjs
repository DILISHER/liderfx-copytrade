// Telefonda olingan MT5 skrinshotiga o'xshagan shamli grafik (portret, dark tema, PNG).
// Yuqorida simvol + joriy narx/foyda, pastda taymfreym paneli (1m faol), o'ngda narx o'qi va teglar.
import pngjsPkg from 'pngjs'
import { cleanCandleRows } from './bot.mjs'

const { PNG } = pngjsPkg

const W = 648
const H = 1152

// 5x7 piksel shrifti (katta harflar + raqamlar + belgilar). Satrlar '/' bilan ajratilgan.
const FONT_SRC = {
  '0': '01110/10001/10011/10101/11001/10001/01110',
  '1': '00100/01100/00100/00100/00100/00100/01110',
  '2': '01110/10001/00001/00010/00100/01000/11111',
  '3': '01110/10001/00001/00110/00001/10001/01110',
  '4': '00010/00110/01010/10010/11111/00010/00010',
  '5': '11111/10000/11110/00001/00001/10001/01110',
  '6': '00110/01000/10000/11110/10001/10001/01110',
  '7': '11111/00001/00010/00100/01000/01000/01000',
  '8': '01110/10001/10001/01110/10001/10001/01110',
  '9': '01110/10001/10001/01111/00001/00010/01100',
  A: '01110/10001/10001/11111/10001/10001/10001',
  B: '11110/10001/10001/11110/10001/10001/11110',
  C: '01110/10001/10000/10000/10000/10001/01110',
  D: '11100/10010/10001/10001/10001/10010/11100',
  E: '11111/10000/10000/11110/10000/10000/11111',
  F: '11111/10000/10000/11110/10000/10000/10000',
  G: '01110/10001/10000/10111/10001/10001/01111',
  H: '10001/10001/10001/11111/10001/10001/10001',
  I: '01110/00100/00100/00100/00100/00100/01110',
  J: '00111/00010/00010/00010/00010/10010/01100',
  K: '10001/10010/10100/11000/10100/10010/10001',
  L: '10000/10000/10000/10000/10000/10000/11111',
  M: '10001/11011/10101/10101/10001/10001/10001',
  N: '10001/11001/10101/10011/10001/10001/10001',
  O: '01110/10001/10001/10001/10001/10001/01110',
  P: '11110/10001/10001/11110/10000/10000/10000',
  Q: '01110/10001/10001/10001/10101/10010/01101',
  R: '11110/10001/10001/11110/10100/10010/10001',
  S: '01111/10000/10000/01110/00001/00001/11110',
  T: '11111/00100/00100/00100/00100/00100/00100',
  U: '10001/10001/10001/10001/10001/10001/01110',
  V: '10001/10001/10001/10001/10001/01010/00100',
  W: '10001/10001/10001/10101/10101/10101/01010',
  X: '10001/01010/00100/00100/00100/01010/10001',
  Y: '10001/01010/00100/00100/00100/00100/00100',
  Z: '11111/00001/00010/00100/01000/10000/11111',
  m: '00000/00000/11010/10101/10101/10101/10101',
  '.': '00000/00000/00000/00000/00000/00110/00110',
  ':': '00000/00110/00110/00000/00110/00110/00000',
  '-': '00000/00000/00000/11111/00000/00000/00000',
  '+': '00000/00100/00100/01110/00100/00100/00000',
  '/': '00001/00010/00010/00100/01000/01000/10000',
  ',': '00000/00000/00000/00000/00110/00100/01000',
  '%': '11001/11010/00010/00100/01000/01011/10011',
  '(': '00010/00100/01000/01000/01000/00100/00010',
  ')': '01000/00100/00010/00010/00010/00100/01000',
  ' ': '00000/00000/00000/00000/00000/00000/00000',
}
const FONT = {}
for (const [ch, rows] of Object.entries(FONT_SRC)) {
  FONT[ch] = rows.split('/').map((row) => parseInt(row, 2))
}

const COL = {
  bg: [10, 10, 10],
  bar: [20, 20, 20],
  grid: [38, 38, 38],
  axis: [46, 46, 46],
  axisText: [190, 190, 190],
  timeText: [150, 150, 150],
  title: [235, 235, 235],
  tfOff: [155, 155, 155],
  tfOnBg: [46, 125, 50],
  up: [0, 200, 83],
  upBorder: [0, 230, 118],
  down: [229, 57, 53],
  downBorder: [255, 82, 82],
  entryLine: [255, 255, 255],
  slLine: [255, 23, 68],
  tpLine: [0, 200, 83],
  black: [0, 0, 0],
  white: [255, 255, 255],
}

const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W', '1M']

function digitsFor(price) {
  const v = Math.abs(Number(price) || 0)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

export function renderMt5Chart(trade, candles, motion) {
  const rowsAll = cleanCandleRows(candles).slice(-42)
  const motionProgress = motion ? Math.max(0, Math.min(1, Number(motion.progress) || 0)) : 1
  const rows = motion && rowsAll.length
    ? rowsAll.map((row, i) => (i === rowsAll.length - 1 ? { ...row, c: row.o + (row.c - row.o) * motionProgress } : row))
    : rowsAll
  const smoothProgress = motionProgress * motionProgress * (3 - 2 * motionProgress)
  const motionFrom = motion && Number.isFinite(Number(motion.fromPrice))
    ? Number(motion.fromPrice)
    : (rowsAll.length > 1 ? rowsAll[rowsAll.length - 2].c : 0)
  const entry = Number(trade.entry) || 0
  const current = Number(trade.current) || (rows.length ? rows[rows.length - 1].c : entry)
  if (rows.length < 2 && !(entry > 0) && !(current > 0)) throw new Error('Grafik uchun maʼlumot yetarli emas')
  const sl = Number(trade.sl) || 0
  const tp = Number(trade.tp) || 0
  const profit = Number(trade.profit)
  const digits = digitsFor(entry || current)
  const dotPrice = motion ? motionFrom + (current - motionFrom) * smoothProgress : current
  const fmt = (v) => Number(v).toFixed(digits)
  const side = String(trade.side || 'BUY').toUpperCase()
  const inProfit = side === 'SELL' ? current <= entry : current >= entry
  const curColor = inProfit ? COL.upBorder : COL.downBorder

  const png = new PNG({ width: W, height: H })
  const data = png.data
  const setPx = (x, y, [r, g, b]) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return
    const i = (y * W + x) * 4
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255
  }
  const fillRect = (x0, y0, w, h, color) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) setPx(x, y, color)
  }
  const hLine = (x0, x1, y, color) => { for (let x = x0; x <= x1; x++) setPx(x, y, color) }
  const vLine = (x, y0, y1, color) => { for (let y = y0; y <= y1; y++) setPx(x, y, color) }
  const textWidth = (text, scale) => text.length * 6 * scale - scale
  const drawText = (raw, x, y, scale, color, align = 'left') => {
    const text = String(raw)
    let cx = x
    if (align === 'right') cx = x - textWidth(text, scale)
    if (align === 'center') cx = Math.round(x - textWidth(text, scale) / 2)
    for (let ci = 0; ci < text.length; ci++) {
      const ch = text[ci]
      const glyph = FONT[ch] || FONT[ch.toUpperCase()] || FONT[' ']
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (glyph[row] & (1 << (4 - col))) {
            fillRect(cx + ci * 6 * scale + col * scale, y + row * scale, scale, scale, color)
          }
        }
      }
    }
    return textWidth(text, scale)
  }

  // Fon + yuqori panel (telefondagi MT5 kabi)
  fillRect(0, 0, W, H, COL.bg)
  const symbolText = String(trade.symbol || '').toUpperCase()
  const sideText = String(trade.side || 'BUY').toUpperCase()
  const titleText = `${sideText} ${symbolText}`
  const titleScale = textWidth(titleText, 4) > 300 ? 3 : 4
  drawText(titleText, W / 2, 14, titleScale, sideText === 'SELL' ? COL.downBorder : COL.upBorder, 'center')
  drawText(fmt(current), W - 14, 12, 4, curColor, 'right')
  if (Number.isFinite(profit)) {
    const profitColor = profit >= 0 ? COL.upBorder : COL.downBorder
    drawText(`${profit >= 0 ? '+' : ''}${profit.toFixed(2)}`, W - 14, 46, 2, profitColor, 'right')
  }
  hLine(0, W - 1, 70, COL.axis)

  // Plot maydoni
  const x0 = 6
  const x1 = W - 108
  const y0 = 78
  const y1 = H - 112
  const plotW = x1 - x0
  const plotH = y1 - y0

  let mn = Infinity; let mx = -Infinity
  const ext = (v) => { if (v < mn) mn = v; if (v > mx) mx = v }
  for (const row of rows) { ext(row.l); ext(row.h) }
  if (entry) ext(entry)
  if (sl) ext(sl)
  if (tp) ext(tp)
  ext(current)
  ext(dotPrice)
  if (!(mx > mn)) { mx += 1; mn -= 1 }
  const pad = (mx - mn) * 0.14
  mn -= pad; mx += pad
  const Y = (v) => Math.round(y1 - ((v - mn) / (mx - mn)) * plotH)
  const slot = rows.length ? plotW / rows.length : plotW
  const bodyW = Math.max(3, Math.min(20, Math.round(slot * 0.62)))
  const X = (i) => Math.round(x0 + slot * i + slot / 2)

  // Gorizontal setka + narx yorliqlari (o'ng o'q)
  for (let i = 0; i <= 8; i++) {
    const price = mn + ((mx - mn) * i) / 8
    const y = Y(price)
    hLine(x0, x1, y, COL.grid)
    drawText(fmt(price), W - 6, y - 7, 2, COL.axisText, 'right')
  }
  // Vertikal setka + vaqt yorliqlari
  const step = Math.max(1, Math.ceil(rows.length / 5))
  for (let i = 0; i < rows.length; i += step) {
    const x = X(i)
    vLine(x, y0, y1, COL.grid)
    const d = new Date(rows[i].ts * 1000)
    const label = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
    drawText(label, Math.max(30, Math.min(x, x1 - 24)), y1 + 12, 2, COL.timeText, 'center')
  }
  // Plot chegarasi
  hLine(x0, x1, y0, COL.axis)
  hLine(x0, x1, y1, COL.axis)
  vLine(x1, y0, y1, COL.axis)

  // Shamlar
  rows.forEach((row, i) => {
    const up = row.c >= row.o
    const body = up ? COL.up : COL.down
    const edge = up ? COL.upBorder : COL.downBorder
    const cx = X(i)
    const yH = Y(row.h); const yL = Y(row.l)
    for (let y = yH; y <= yL; y++) setPx(cx, y, edge)
    if (bodyW > 6) { for (let y = yH; y <= yL; y++) setPx(cx - 1, y, edge) }
    const yTop = Y(Math.max(row.o, row.c))
    const yBot = Y(Math.min(row.o, row.c))
    const bx = cx - Math.floor(bodyW / 2)
    fillRect(bx, yTop, bodyW, Math.max(2, yBot - yTop + 1), body)
    for (let x = bx; x < bx + bodyW; x++) {
      setPx(x, yTop, edge); setPx(x, Math.max(yTop, yBot), edge)
    }
  })

  const dashedLine = (value, color) => {
    if (!value) return
    const y = Y(value)
    for (let x = x0; x <= x1; x += 2) {
      if (((x - x0) % 14) < 9) { setPx(x, y, color); setPx(x, y + 1, color) }
    }
  }
  const tag = (value, bg, fg) => {
    if (!value) return
    const y = Y(value)
    const ty = Math.max(y0 + 2, Math.min(y1 - 22, y - 11))
    fillRect(x1 + 2, ty, W - x1 - 6, 22, bg)
    drawText(fmt(value), (x1 + W) / 2, ty + 4, 2, fg, 'center')
  }

  // Daraja chiziqlari + teglar
  dashedLine(tp, COL.tpLine)
  dashedLine(sl, COL.slLine)
  dashedLine(entry, COL.entryLine)
  tag(tp, COL.tpLine, COL.white)
  tag(sl, COL.slLine, COL.white)
  tag(entry, [232, 232, 232], COL.black)
  dashedLine(dotPrice, curColor)
  tag(dotPrice, inProfit ? COL.up : COL.down, COL.white)
  if (motion) {
    const lx = rows.length ? X(rows.length - 1) : x1 - 10
    const ly = Y(dotPrice)
    const radius = 9 + 6 * Math.abs(Math.sin((Number(motion.pulse) || 0) * 0.9))
    for (let a = 0; a < Math.PI * 2; a += 0.12) {
      setPx(lx + Math.round(Math.cos(a) * radius), ly + Math.round(Math.sin(a) * radius), curColor)
      setPx(lx + Math.round(Math.cos(a) * (radius - 2)), ly + Math.round(Math.sin(a) * (radius - 2)), curColor)
    }
    fillRect(lx - 3, ly - 3, 7, 7, curColor)
  }

  // Bitim yorlig'i
  if (entry) {
    const label = `${side} ${numLabel(trade.volume)}`
    const labelY = Math.max(y0 + 4, Y(entry) - 30)
    fillRect(x0 + 5, labelY - 3, textWidth(label, 2) + 8, 20, COL.bg)
    drawText(label, x0 + 9, labelY, 2, COL.white)
  }

  // Holat banneri: OCHILDI (yashil) / BITIM YOPILDI (qizil) — plot pastida ajralib turadi.
  const bannerText = trade.state === 'closed' ? 'BITIM YOPILDI' : trade.state === 'open' ? 'OCHILDI' : null
  if (bannerText) {
    const bColor = trade.state === 'closed' ? COL.downBorder : COL.upBorder
    const bW = textWidth(bannerText, 4) + 36
    const bX = Math.round((x0 + x1) / 2 - bW / 2)
    const bY = y1 - 52
    fillRect(bX, bY, bW, 36, [16, 16, 16])
    hLine(bX, bX + bW - 1, bY, bColor)
    hLine(bX, bX + bW - 1, bY + 35, bColor)
    vLine(bX, bY, bY + 35, bColor)
    vLine(bX + bW - 1, bY, bY + 35, bColor)
    drawText(bannerText, (x0 + x1) / 2, bY + 6, 4, bColor, 'center')
  }

  // Pastki taymfreym paneli (telefondagi MT5 kabi): 1m faol
  const barY = H - 56
  fillRect(0, barY, W, 56, COL.bar)
  hLine(0, W - 1, barY, COL.axis)
  const slotW = W / TIMEFRAMES.length
  TIMEFRAMES.forEach((label, i) => {
    const sx = Math.round(i * slotW)
    const cx = Math.round(sx + slotW / 2)
    if (i === 0) fillRect(sx + 6, barY + 6, Math.round(slotW) - 12, 44, COL.tfOnBg)
    drawText(label, cx, barY + 18, 3, i === 0 ? COL.white : COL.tfOff, 'center')
  })

  return PNG.sync.write(png)
}

function numLabel(value) {
  const n = Number(value)
  return Number.isFinite(n) ? String(n) : '0'
}
