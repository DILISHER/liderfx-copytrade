// MT5 terminali skrinshotiga o'xshagan shamli grafik (dark tema, PNG).
// QuickChart chizig'i o'rniga: yuqori/lowdan shamlar, o'ngda narx o'qi va teglar,
// Entry/SL/TP chiziqlari. Sof JS + pngjs, tarmoqqa chiqmaydi.
import pngjsPkg from 'pngjs'
import { cleanCandleRows } from './bot.mjs'

const { PNG } = pngjsPkg

const W = 800
const H = 450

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
  grid: [38, 38, 38],
  axis: [46, 46, 46],
  axisText: [190, 190, 190],
  timeText: [150, 150, 150],
  title: [230, 230, 230],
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

function digitsFor(price) {
  const v = Math.abs(Number(price) || 0)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

export function renderMt5Chart(trade, candles) {
  const rows = cleanCandleRows(candles).slice(-42)
  if (rows.length < 2) throw new Error('Grafik uchun shamlar yetarli emas')
  const entry = Number(trade.entry) || 0
  const current = Number(trade.current) || rows[rows.length - 1].c
  const sl = Number(trade.sl) || 0
  const tp = Number(trade.tp) || 0
  const digits = digitsFor(entry || current)
  const fmt = (v) => Number(v).toFixed(digits)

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
  const textWidth = (text, scale) => text.length * 6 * scale - scale
  const drawText = (raw, x, y, scale, color, align = 'left') => {
    const text = String(raw).toUpperCase()
    let cx = x
    if (align === 'right') cx = x - textWidth(text, scale)
    if (align === 'center') cx = Math.round(x - textWidth(text, scale) / 2)
    for (let ci = 0; ci < text.length; ci++) {
      const glyph = FONT[text[ci]] || FONT[' ']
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

  // Fon
  fillRect(0, 0, W, H, COL.bg)

  // Sarlavha (MT5 kabi chap tepada) + OHLC afsonasi
  drawText(`${trade.symbol},M1`, 10, 8, 3, COL.title)
  const last = rows[rows.length - 1]
  const lastColor = last.c >= last.o ? COL.upBorder : COL.downBorder
  drawText(`O ${fmt(last.o)}  H ${fmt(last.h)}  L ${fmt(last.l)}  C ${fmt(last.c)}`, 10, 36, 2, lastColor)

  // Plot maydoni
  const x0 = 6
  const x1 = W - 106
  const y0 = 62
  const y1 = H - 38
  const plotW = x1 - x0
  const plotH = y1 - y0

  let mn = Infinity; let mx = -Infinity
  const ext = (v) => { if (v < mn) mn = v; if (v > mx) mx = v }
  for (const row of rows) { ext(row.l); ext(row.h) }
  if (entry) ext(entry)
  if (sl) ext(sl)
  if (tp) ext(tp)
  ext(current)
  if (!(mx > mn)) { mx += 1; mn -= 1 }
  const pad = (mx - mn) * 0.14
  mn -= pad; mx += pad
  const Y = (v) => Math.round(y1 - ((v - mn) / (mx - mn)) * plotH)
  const slot = plotW / rows.length
  const bodyW = Math.max(3, Math.min(22, Math.round(slot * 0.62)))
  const X = (i) => Math.round(x0 + slot * i + slot / 2)

  // Gorizontal setka + narx yorliqlari (o'ng o'q)
  for (let i = 0; i <= 6; i++) {
    const price = mn + ((mx - mn) * i) / 6
    const y = Y(price)
    for (let x = x0; x <= x1; x++) setPx(x, y, COL.grid)
    drawText(fmt(price), W - 6, y - 7, 2, COL.axisText, 'right')
  }
  // Vertikal setka + vaqt yorliqlari
  const step = Math.max(1, Math.ceil(rows.length / 6))
  for (let i = 0; i < rows.length; i += step) {
    const x = X(i)
    for (let y = y0; y <= y1; y++) setPx(x, y, COL.grid)
    const d = new Date(rows[i].ts * 1000)
    const label = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
    drawText(label, Math.max(30, Math.min(x, x1 - 24)), y1 + 10, 2, COL.timeText, 'center')
  }
  // Plot chegarasi
  for (let x = x0; x <= x1; x++) { setPx(x, y0, COL.axis); setPx(x, y1, COL.axis) }
  for (let y = y0; y <= y1; y++) setPx(x1, y, COL.axis)

  // Shamlar
  rows.forEach((row, i) => {
    const up = row.c >= row.o
    const body = up ? COL.up : COL.down
    const edge = up ? COL.upBorder : COL.downBorder
    const cx = X(i)
    const yH = Y(row.h); const yL = Y(row.l)
    for (let y = yH; y <= yL; y++) { setPx(cx, y, edge); if (bodyW > 6) setPx(cx - 1, y, edge) }
    const yTop = Y(Math.max(row.o, row.c))
    const yBot = Y(Math.min(row.o, row.c))
    fillRect(cx - Math.floor(bodyW / 2), yTop, bodyW, Math.max(2, yBot - yTop + 1), body)
    // tana chegarasi
    for (let x = cx - Math.floor(bodyW / 2); x < cx - Math.floor(bodyW / 2) + bodyW; x++) {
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

  // Joriy narx chizig'i (MT5dagi kabi) + o'q tegi
  const side = String(trade.side || 'BUY').toUpperCase()
  const inProfit = side === 'SELL' ? current <= entry : current >= entry
  const curColor = inProfit ? COL.upBorder : COL.downBorder
  dashedLine(current, curColor)
  tag(current, inProfit ? COL.up : COL.down, COL.white)

  // Bitim yorlig'i (Entry chizig'i chapida)
  if (entry) {
    const label = `${side} ${numLabel(trade.volume)}`
    const labelY = Math.max(y0 + 4, Y(entry) - 26)
    fillRect(x0 + 5, labelY - 3, textWidth(label, 2) + 8, 20, COL.bg)
    drawText(label, x0 + 9, labelY, 2, COL.white)
  }

  return PNG.sync.write(png)
}

function numLabel(value) {
  const n = Number(value)
  return Number.isFinite(n) ? String(n) : '0'
}
