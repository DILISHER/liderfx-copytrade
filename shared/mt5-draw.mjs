// MT5 mobil (Android) grafigining chizmasi. Server skrinshoti ham, ilovadagi jonli grafik ham shundan chiziladi.
// Barcha o'lchamlar kengligi 1080 bo'lgan telefon ekraniga nisbatan.

export const DEFAULT_THEME = { bg: '#000000', up: '#26a69a', upBody: '#26a69a', down: '#ef5350', downBody: '#ef5350' }

const PLOT_R = 899
const LAST_X = 640
const TIME_H = 48
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const NAMES = { XAU: 'Gold', XAG: 'Silver', EUR: 'Euro', GBP: 'Great Britain Pound', USD: 'US Dollar', JPY: 'Japanese Yen', CHF: 'Swiss Franc', AUD: 'Australian Dollar', NZD: 'New Zealand Dollar', CAD: 'Canadian Dollar', BTC: 'Bitcoin', ETH: 'Ethereum' }

export function isLight(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 128
}

export function chromeColors(theme) {
  const light = isLight(theme.bg)
  return {
    light,
    text: light ? '#1c1c1c' : '#e8e8e8',
    icon: light ? '#333333' : '#d6d6d6',
    frame: light ? '#a9adb6' : '#43464d',
    symbol: light ? '#1976d2' : '#4a9df8',
    active: light ? '#1976d2' : '#3d8bf2',
    sl: light ? '#d32f2f' : '#ff4d57',
    tp: light ? '#00873c' : '#00c853',
  }
}

/**
 * Narx `level` ga yetsa bitim natijasi (hisob valyutasida). Hisoblab bo'lmasa null.
 * Kotirovka hisob valyutasida bo'lmasa (JPY, kross juftlik) joriy foydadan kurs olinadi.
 */
export function moneyAt({ symbol, side, volume, entry, level, current, profit, contract, currency }) {
  if (!(entry > 0) || !(level > 0) || !(volume > 0) || !(contract > 0)) return null
  const dir = side === 'SELL' ? -1 : 1
  const raw = (level - entry) * dir * volume * contract
  const pair = String(symbol).toUpperCase()
  const usdAccount = !currency || currency === 'USD' || currency === 'USC'
  if (usdAccount && pair.slice(3, 6) === 'USD') return raw
  if (usdAccount && pair.startsWith('USD')) return raw / level
  const moved = (current - entry) * dir * volume * contract
  return current > 0 && moved && profit && Math.sign(moved) === Math.sign(profit) ? raw * (profit / moved) : null
}

function moneyText(value, currency) {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''
  const sign = value < 0 ? '−' : '+'
  const amount = Math.abs(value).toFixed(2)
  return !currency || currency === 'USD' ? `${sign}$${amount}` : `${sign}${amount} ${currency}`
}

export function digitsFor(price) {
  const v = Math.abs(Number(price) || 0)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

function description(symbol) {
  const base = NAMES[symbol.slice(0, 3).toUpperCase()]
  const quote = NAMES[symbol.slice(3, 6).toUpperCase()]
  return base && quote ? `${base} vs ${quote}` : ''
}

const pad2 = (n) => String(n).padStart(2, '0')
// Shamlar vaqti broker soatida keladi. Broker soatining UTC dan farqi (soniya) oxirgi shamdan
// topiladi; bozor yopiq bo'lsa (oxirgi sham eski) aniqlab bo'lmaydi - null.
export function brokerShiftSec(lastTs, nowMs = Date.now(), tf = 300) {
  const delta = Number(lastTs) - nowMs / 1000 + tf / 2
  const offset = Math.round(delta / 1800) * 1800
  return Math.abs(delta - offset) <= Math.max(600, tf / 2 + 60) && Math.abs(offset) <= 14 * 3600 ? offset : null
}
const timeLabel = (ts) => { const d = new Date(ts * 1000); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}` }

// Shamlar orasidagi eng kichik qadam — taymfreym (M1, M5 ...).
export function timeframeOf(rows) {
  let step = 0
  for (let i = 1; i < rows.length; i++) {
    const d = rows[i].ts - rows[i - 1].ts
    if (d > 0 && (!step || d < step)) step = d
  }
  return step || 300
}

/**
 * Grafik maydoni (ramka, sarlavha, shamlar, narx va vaqt o'qlari).
 * o = { height, rows: [{ts,o,h,l,c,s}], symbol, side, volume, entry, sl, tp, price, theme, now,
 *       openTime (bitim ochilgan vaqt, sham ts bilan bir xil soatda), slMoney, tpMoney, currency }
 * `font(size, weight)` — ixtiyoriy, server o'z shriftini beradi.
 * `price` — hozirgi bid. rows[i].s — spred (bo'lsa ask chizig'i ham chiziladi).
 */
export function drawMt5Chart(ctx, o) {
  const theme = o.theme || DEFAULT_THEME
  const color = chromeColors(theme)
  const H = o.height
  const plotH = H - TIME_H
  const rows = o.rows.slice(-100)
  const entry = Number(o.entry) || 0
  const sl = Number(o.sl) || 0
  const tp = Number(o.tp) || 0
  const last = rows[rows.length - 1]
  const bid = Number(o.price) || (last ? last.c : entry)
  if (last) rows[rows.length - 1] = { ...last, c: bid, h: Math.max(last.h, bid), l: Math.min(last.l, bid) }
  const spread = last && last.s > 0 ? last.s : 0
  const ask = spread ? bid + spread : 0
  const digits = digitsFor(entry || bid)
  const fmt = (v) => Number(v).toFixed(digits)
  const fontOf = o.font ?? ((size, weight) => `${weight} ${size}px Roboto, system-ui, sans-serif`)
  const font = (size, weight = 400) => { ctx.font = fontOf(size, weight) }

  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, 1080, H)

  let mn = Infinity
  let mx = -Infinity
  for (const v of [...rows.flatMap((r) => [r.l, r.h]), entry, sl, tp, bid, ask]) {
    if (v) { mn = Math.min(mn, v); mx = Math.max(mx, v) }
  }
  if (!(mx > mn)) { mx = (mx > 0 ? mx : 1) * 1.001; mn = mx * 0.998 }
  // Yuqorida sarlavha uchun, pastda ozgina joy qoladi.
  const top = 210
  const bottom = plotH - 90
  const Y = (v) => bottom - ((v - mn) / (mx - mn)) * (bottom - top)
  const priceAt = (y) => mn + ((bottom - y) / (bottom - top)) * (mx - mn)

  const rect = (x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h) }
  const text = (value, x, y, size, fill, weight = 400) => { font(size, weight); ctx.fillStyle = fill; ctx.fillText(value, x, y) }
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  // Shamlar
  const slot = Math.min(11, LAST_X / Math.max(1, rows.length))
  const body = Math.max(3, Math.round(slot * 0.55))
  const X = (i) => LAST_X - slot * (rows.length - 1 - i)
  rows.forEach((r, i) => {
    const up = r.c >= r.o
    const x = X(i)
    const edge = up ? theme.up : theme.down
    const fill = up ? theme.upBody : theme.downBody
    rect(x - 1, Y(r.h), 2, Math.max(1, Y(r.l) - Y(r.h)), edge)
    const yT = Y(Math.max(r.o, r.c))
    const h = Math.max(2, Y(Math.min(r.o, r.c)) - yT)
    rect(x - body / 2, yT, body, h, edge)
    // Ichi boshqa rangda bo'lgan shamlar (yashil-qora, oq-qora ko'rinishlar).
    if (fill !== edge && h > 3 && body > 3) rect(x - body / 2 + 1.5, yT + 1.5, body - 3, h - 3, fill)
  })

  // Ramka
  rect(0, 0, PLOT_R + 1, 3, color.frame)
  rect(PLOT_R - 2, 0, 3, plotH, color.frame)
  rect(0, plotH - 3, PLOT_R + 1, 3, color.frame)

  // Sarlavha
  const symbol = String(o.symbol || '')
  const tf = timeframeOf(rows)
  const tfName = tf >= 3600 ? `H${Math.round(tf / 3600)}` : `M${Math.round(tf / 60)}`
  text(symbol, 11, 57, 37, color.symbol, 700)
  font(37, 700)
  const sw = ctx.measureText(symbol).width
  ctx.fillStyle = color.symbol
  ctx.beginPath(); ctx.moveTo(sw + 20, 40); ctx.lineTo(sw + 40, 40); ctx.lineTo(sw + 30, 52); ctx.closePath(); ctx.fill()
  text(tfName, sw + 49, 57, 36, color.text)
  text(description(symbol), 11, 98, 35, color.text)
  const bar = rows[rows.length - 1]
  if (bar) text(`${fmt(bar.o)} ${fmt(bar.h)} ${fmt(bar.l)} ${fmt(bar.c)}`, 11, 139, 34, color.text)

  // Narx o'qi
  for (let y = 48; y < plotH - 30; y += 76.75) {
    rect(PLOT_R, y - 1, 6, 2, color.frame)
    text(fmt(priceAt(y)), 906, y + 12, 34, color.text)
  }
  for (let i = 0; i < 3; i++) { ctx.fillStyle = color.text; ctx.beginPath(); ctx.arc(971 + i * 22, plotH - 44, 5.5, 0, Math.PI * 2); ctx.fill() }

  // Vaqt o'qi
  ctx.textAlign = 'center'
  if (bar) {
    for (let x = 3; x <= 760; x += 238) {
      const i = rows.length - 1 - Math.round((LAST_X - x) / slot)
      const ts = i >= 0 && i < rows.length ? rows[i].ts : bar.ts + Math.round((x - LAST_X) / slot) * tf
      rect(x - 1, plotH, 2, 8, color.frame)
      text(timeLabel(ts + (Number(o.tsShift) || 0)), x + 2, plotH + 40, 34, color.text)
    }
  }
  ctx.textAlign = 'left'

  // Bitim darajalari: SL va TP butun kenglikda, pul hisobi bilan.
  const dash = (from, y, stroke) => {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 3
    ctx.setLineDash([18, 8, 4, 8])
    ctx.beginPath(); ctx.moveTo(from, y); ctx.lineTo(PLOT_R, y); ctx.stroke()
    ctx.setLineDash([])
  }
  const labels = []
  const level = (v, stroke, name, money) => {
    if (!v) return
    const y = Math.round(Y(v))
    dash(0, y, stroke)
    const value = [name, moneyText(money, o.currency)].filter(Boolean).join('   ')
    text(value, 11, y - 10, 34, stroke, 700)
    font(34, 700)
    labels.push({ x: 11, w: ctx.measureText(value).width, y: y - 10 })
  }
  level(sl, color.sl, 'SL', o.slMoney)
  level(tp, color.tp, 'TP', o.tpMoney)

  // Kirish: bitim ochilgan shamdan boshlanadi (ko'rinadigan shamlardan eski bo'lsa — chap chetdan).
  if (entry) {
    const y = Math.round(Y(entry))
    const openTime = Number(o.openTime) || 0
    let at = -1
    for (let i = 0; i < rows.length; i++) if (rows[i].ts <= openTime) at = i
    const x = at >= 0 ? X(at) : 0
    // Kirish chizig‘i SL/TP kabi butun kenglikda: SELL — qizil, BUY — yashil.
    const sell = String(o.side).toUpperCase() === 'SELL'
    dash(0, y, sell ? color.sl : color.tp)
    if (at >= 0) {
      // MT5 kabi strelka: SELL — tepadan pastga, BUY — pastdan tepaga.
      const d = sell ? -1 : 1
      ctx.fillStyle = sell ? color.sl : color.tp
      ctx.beginPath()
      ctx.moveTo(x, y); ctx.lineTo(x - 15, y + d * 22); ctx.lineTo(x - 6, y + d * 22); ctx.lineTo(x - 6, y + d * 40)
      ctx.lineTo(x + 6, y + d * 40); ctx.lineTo(x + 6, y + d * 22); ctx.lineTo(x + 15, y + d * 22)
      ctx.closePath(); ctx.fill()
    }
    // Yozuv oxirgi shamdan o'ngdagi bo'sh joyda turadi — shamlarni yopmaydi.
    const value = `${String(o.side || '').toUpperCase()} ${o.volume}`
    font(34, 700)
    const lx = LAST_X + 22
    const w = ctx.measureText(value).width
    const clash = (ly) => labels.some((l) => Math.abs(l.y - ly) < 34 && lx < l.x + l.w + 12 && l.x < lx + w + 12)
    text(value, lx, clash(y - 10) ? y + 36 : y - 10, 34, sell ? color.sl : color.tp, 700)
  }

  // Ask va bid chiziqlari
  if (ask) rect(0, Math.round(Y(ask)) - 1, PLOT_R, 3, theme.down)
  rect(0, Math.round(Y(bid)) - 1, PLOT_R, 3, theme.up)

  // O'ngdagi teglar
  const bidTop = Math.round(Y(bid)) - 19
  const tag = (top2, h, fill) => rect(903, top2, 148, h, fill)
  const white = (fill) => (isLight(fill) ? '#000000' : '#ffffff')
  if (ask) {
    const y = Math.round(Y(ask))
    tag(y - 20, 40, theme.down)
    text(fmt(ask), 912, y + 12, 34, white(theme.down))
  }
  const taken = []
  for (const [v, stroke] of [[sl, color.sl], [tp, color.tp], [entry, String(o.side).toUpperCase() === 'SELL' ? color.sl : color.tp]]) {
    if (!v) continue
    let t = Math.round(Y(v)) - 20
    // Bid qutisi yoki boshqa teg ustiga tushsa, suriladi.
    for (let i = 0; i < 4; i++) {
      const hit = [[bidTop, 76], ...taken].find(([a, h]) => t < a + h && t + 40 > a)
      if (!hit) break
      t = t + 20 >= hit[0] + hit[1] / 2 ? hit[0] + hit[1] : hit[0] - 40
    }
    taken.push([t, 40])
    tag(t, 40, stroke)
    text(fmt(v), 912, t + 32, 34, white(stroke))
  }
  // Bid tegi + shu sham yopilishigacha qolgan vaqt (MT5 kabi).
  const upTag = theme.up
  tag(bidTop, 76, upTag)
  const left = tf - (Math.floor((o.now ?? Date.now()) / 1000) % tf)
  text(fmt(bid), 912, bidTop + 31, 34, white(upTag))
  text(left >= 3600 ? `${Math.floor(left / 3600)}:${pad2(Math.floor(left / 60) % 60)}:${pad2(left % 60)}` : `${pad2(Math.floor(left / 60))}:${pad2(left % 60)}`, 912, bidTop + 69, 34, white(upTag))
}
