// Telegram bot yordamchilari: grafik-vijdet URLsi, inline tugmalar, callback parsing.
// Sof funksiyalar — tarmoqqa chiqmaydi, unit test bilan tekshiriladi.
import { timeframeOf } from '../shared/mt5-draw.mjs'
import { COPY_MAGIC } from '../vps/copy.mjs'

export function isCopyPosition(pos) {
  return Number(pos?.magic) === COPY_MAGIC || String(pos?.comment ?? '').startsWith('LF:')
}

export function parseCommandCallback(data) {
  const match = String(data ?? '').match(/^lf:(close|be):([A-Za-z0-9-]{8,64})$/)
  if (!match) return null
  return { action: match[1], accountId: match[2] }
}

export function commandTypeForAction(action) {
  return action === 'be' ? 'breakeven' : 'close_all'
}

// Treyder: SAVE (yopish) + XAVFSIZ (SLni foydaga). Follower: faqat SAVE (nusxalarni yopish).
export function tradeKeyboard(accountId, role) {
  const save = { text: '💾 SAVE — yopish', callback_data: `lf:close:${accountId}` }
  if (role === 'trader') {
    return { inline_keyboard: [[save, { text: '🛡️ XAVFSIZ', callback_data: `lf:be:${accountId}` }]] }
  }
  return { inline_keyboard: [[save]] }
}

function numOf(value) { const n = Number(value); return Number.isFinite(n) ? n : 0 }

export function cleanCandleRows(candles) {
  if (!Array.isArray(candles)) return []
  const rows = []
  for (const row of candles.slice(-120)) {
    if (!Array.isArray(row) || row.length < 5) continue
    const [ts, o, h, l, c] = row.map(Number)
    if (![ts, o, h, l, c].every(Number.isFinite) || !(ts > 0) || !(h >= l)) continue
    const s = Number(row[5])
    rows.push(s > 0 ? { ts, o, h, l, c, s } : { ts, o, h, l, c })
  }
  return rows
}

function fmtMinute(ts) {
  const date = new Date(ts * 1000)
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(11, 16) : ''
}

// Haqiqiy shamlar (M5; eski agentdan M1) grafigi: Yopilish chizig'i + High/Low + Entry/SL/TP.
export function realChartConfig(trade, rows) {
  const tf = `M${Math.round(timeframeOf(rows) / 60)}`
  const labels = rows.map((row) => fmtMinute(row.ts))
  const flat = (value) => rows.map(() => value)
  const datasets = [
    { label: 'High', data: rows.map((row) => row.h), borderColor: 'rgba(37,99,235,0.35)', borderWidth: 1, pointRadius: 0, fill: false },
    { label: 'Low', data: rows.map((row) => row.l), borderColor: 'rgba(37,99,235,0.35)', borderWidth: 1, pointRadius: 0, fill: false },
    {
      label: `Close · ${tf}`, data: rows.map((row) => row.c), borderColor: '#2563eb',
      backgroundColor: 'rgba(37,99,235,0.12)', fill: true, borderWidth: 2, pointRadius: 0, tension: 0,
    },
  ]
  const sl = numOf(trade.sl); const tp = numOf(trade.tp); const entry = numOf(trade.entry)
  if (sl > 0) datasets.push({ label: `SL ${sl}`, data: flat(sl), borderColor: '#dc2626', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (tp > 0) datasets.push({ label: `TP ${tp}`, data: flat(tp), borderColor: '#16a34a', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (entry > 0) datasets.push({ label: `Entry ${entry}`, data: flat(entry), borderColor: '#111827', borderDash: [2, 3], fill: false, pointRadius: 0 })
  return {
    type: 'line',
    data: { labels, datasets },
    options: {
      plugins: {
        title: { display: true, text: `${trade.symbol} · ${tf} · ${trade.side} · ${trade.volume} lot` },
        legend: { labels: { boxWidth: 12 } },
      },
      scales: { y: { title: { display: true, text: String(trade.symbol) } } },
    },
  }
}

function schematicConfig(trade) {
  const entry = numOf(trade.entry)
  const current = numOf(trade.current) || entry
  const sl = numOf(trade.sl); const tp = numOf(trade.tp)
  const datasets = [
    {
      label: 'Narx', data: [entry, current], borderColor: '#2563eb',
      backgroundColor: 'rgba(37,99,235,0.18)', fill: true, tension: 0, pointRadius: 4,
    },
  ]
  if (sl > 0) datasets.push({ label: `SL ${sl}`, data: [sl, sl], borderColor: '#dc2626', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (tp > 0) datasets.push({ label: `TP ${tp}`, data: [tp, tp], borderColor: '#16a34a', borderDash: [7, 5], fill: false, pointRadius: 0 })
  datasets.push({ label: `Entry ${entry}`, data: [entry, entry], borderColor: '#111827', borderDash: [2, 3], fill: false, pointRadius: 0 })
  return {
    type: 'line',
    data: { labels: ['Ochilish', 'Hozir'], datasets },
    options: {
      plugins: {
        title: { display: true, text: `${trade.symbol} · ${trade.side} · ${trade.volume} lot` },
        legend: { labels: { boxWidth: 12 } },
      },
      scales: { y: { title: { display: true, text: String(trade.symbol) } } },
    },
  }
}

// Grafik-vijdet URLsi (statik zaxira). Shamlar bo'lsa — haqiqiy M1 grafik.
export function buildChartUrl(trade, candles) {
  const rows = cleanCandleRows(candles)
  const config = rows.length >= 2 ? realChartConfig(trade, rows) : schematicConfig(trade)
  return `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(config))}&w=900&h=500&backgroundColor=white`
}

export function tradeCaption({ symbol, side, volume, entry, current, sl, tp, profit, isCopy }) {
  const fmt = (value) => { const n = Number(value); return Number.isFinite(n) ? String(n) : '—' }
  const lines = [
    `${side === 'SELL' ? '🔻' : '📈'} ${symbol} · ${side} · ${volume} lot${isCopy ? ' · nusxa' : ''}`,
    `Ochilish: ${fmt(entry)}${current ? ` · Hozir: ${fmt(current)}` : ''}`,
  ]
  if (Number(sl) > 0) lines.push(`SL: ${fmt(sl)}`)
  if (Number(tp) > 0) lines.push(`TP: ${fmt(tp)}`)
  if (profit != null && Number.isFinite(Number(profit))) {
    lines.push(`Suzuvchi: ${Number(profit) >= 0 ? '+' : ''}${fmt(profit)}`)
  }
  return lines.join('\n')
}

// ---- Telegram HTML vijet (Bot API 10.4): chat ichida jonli MT5-grafik ----
// Kod bir marta yuboriladi, bot har 3 soniyada chat_data ni yangilab boradi (≤1024 bayt).
// Vijet canvasda shamlarni chizadi va narxni rAF bilan silliq animatsiya qiladi.

const clockFmts = new Map()
function clockFmtFor(tz) {
  if (!clockFmts.has(tz)) clockFmts.set(tz, new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }))
  return clockFmts.get(tz)
}

export function fmtClock(ms, tz) {
  const date = new Date(Number(ms))
  return Number.isFinite(date.getTime()) ? clockFmtFor(tz || 'Asia/Tashkent').format(date) : '--:--'
}

// O'quvchining mintaqasi ma'lum bo'lsa (ilovadan) - oddiy matn. Noma'lum bo'lsa va kanalda -
// Telegramning o'zi o'quvchi vaqtida chiqaradi (tg-time, HTML rejimi). Joy nomi yozilmaydi.
export function clockText(ms, tz) {
  if (tz) return fmtClock(ms, tz)
  const sec = Math.floor(Number(ms) / 1000)
  return sec > 0 ? `<tg-time unix="${sec}" format="t">${fmtClock(ms)}</tg-time>` : fmtClock(ms)
}

// Telegram chegarasi ko'rinadigan matnga qo'yiladi: teg o'rtasidan kesilib xabar rad etilmasin.
export function clipCaption(text, max = 1024) {
  const lines = String(text).split('\n')
  const visible = () => lines.join('\n').replace(/<[^>]+>/g, '').length
  while (lines.length > 1 && visible() > max) lines.pop()
  return visible() > max ? lines.join('\n').slice(0, max) : lines.join('\n')
}

const escapeHtml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// MT5 vaqtni broker soati bo'yicha beradi (masalan UTC+2). Hodisa hozirgina bo'lgan bo'lsa,
// farq yarim soatga karrali bo'ladi — shu farqni qaytaradi, aks holda 0.
export function brokerOffsetMs(brokerMs, nowMs = Date.now()) {
  if (!(brokerMs > 0)) return 0
  const delta = nowMs - brokerMs
  const offset = Math.round(delta / 1800000) * 1800000
  return Math.abs(delta - offset) <= 120000 && Math.abs(offset) <= 14 * 3600000 ? offset : 0
}

// Ochilgan payt: avval o'zimiz ko'rgan vaqt (agent, keyin server). Ko'rmagan bo'lsak, MT5 tarixidagi
// ikki vaqt orasidagi farq — ikkalasi bitta soatda, shuning uchun vaqt mintaqasi ta'sir qilmaydi.
// 0 = noma'lum (xabarda davomiylik yozilmaydi, "0 soniya" chiqmaydi).
export function tradeOpenedAt(info, trackedOpenedAt, closedAt) {
  for (const seen of [Number(info.openedAt), Number(trackedOpenedAt)]) if (seen > 0 && seen <= closedAt) return seen
  const span = (Number(info.closeTime) - Number(info.openTime)) * 1000
  if (info.fromHistory && Number(info.openTime) > 0 && span >= 0) return closedAt - span
  return 0
}

export function fmtDuration(ms) {
  const totalSec = Math.max(0, Math.round((Number(ms) || 0) / 1000))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const sec = totalSec % 60
  const parts = []
  if (h > 0) parts.push(`${h} soat`)
  if (m > 0) parts.push(`${m} daqiqa`)
  if (sec > 0 || parts.length === 0) parts.push(`${sec} soniya`)
  return parts.join(' ')
}

export function priceDigits(price) {
  const v = Math.abs(Number(price) || 0)
  if (v < 20) return 5
  if (v < 100) return 4
  if (v < 1000) return 3
  return 2
}

export function fmtPrice(value, digits) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(digits ?? priceDigits(n))
}

function fmtMoney(value) {
  const n = Number(value) || 0
  const fixed = n.toFixed(2)
  return fixed.endsWith('.00') ? fixed.slice(0, -3) : fixed
}

function fmtSignedMoney(value) {
  const n = Number(value) || 0
  return `${n >= 0 ? '+' : ''}${fmtMoney(n)}`
}

export function buildOpenCaption({ symbol, side, volume, entry, sl, tp, openedAtMs, isCopy, tpExpProfit, slExpLoss, origin, changeHistory, late, tz }) {
  const d = priceDigits(entry)
  const lines = [
    `${side === 'SELL' ? '🔴' : '🟢'} ${side} - ${escapeHtml(symbol)}${isCopy ? ' · 🔁' : ''}${origin ? ' ' + origin : ''}`,
    '',
    `📊 ENTRY- ${fmtPrice(entry, d)}`,
    `🎰 Lot - ${volume}`,
    '',
  ]
  if (Number(tp) > 0) lines.push(`🎯 TP: ${fmtPrice(tp, d)}  ${fmtSignedMoney(tpExpProfit)}💲`)
  if (Number(sl) > 0) lines.push(`🛑 SL: ${fmtPrice(sl, d)}  -${fmtMoney(slExpLoss)}💲`)
  lines.push(`🕔 Open: ${clockText(openedAtMs, tz)}`)
  lines.push('', '🟢 OCHILDI')
  if (Number(late) > 0) lines.push('', `⏳ Broker narxi farqi sababli kechikib ochildi: narx treyder narxiga ${Math.round(late)} soniyada qaytdi.`)
  if (Array.isArray(changeHistory) && changeHistory.length) {
    lines.push('', "✏️ O'zgartirildi:")
    for (const h of changeHistory.slice(-10)) {
      const icon = h.kind === 'xavfsiz' ? '🛡️' : h.kind === 'tp' ? '🎯' : '🛑'
      if (h.kind === 'own') {
        lines.push(`✋ O'zingiz o'zgartirdingiz · ${clockText(h.t, tz)}`)
        continue
      }
      const label = h.kind === 'xavfsiz' ? 'XAVFSIZ' : h.kind === 'tp' ? 'TP' : 'SL'
      const pricePart = h.price != null && Number.isFinite(Number(h.price)) ? ` ${fmtPrice(h.price, d)}` : ''
      lines.push(`${icon} ${label}${pricePart} · ${clockText(h.t, tz)}`)
    }
  }
  return lines.join('\n')
}

export function buildCloseCaption({ symbol, side, volume, entry, closePrice, profit, openedAtMs, closedAtMs, cause, isCopy, origin, tz }) {
  const d = priceDigits(entry)
  const p = Number(profit) || 0
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const head = `${side === 'SELL' ? '🔴' : '🟢'} ${side} - ${esc(symbol)}${isCopy ? ' · 🔁' : ''}${origin ? ' ' + origin : ''}`
  const entryLine = `📊 ENTRY: ${fmtPrice(entry, d)} - ${fmtPrice(closePrice, d)}`
  const money = (v) => `${v >= 0 ? '💰 +' : '🩸 '}${fmtMoney(v)}💲${v < 0 ? '🩸' : ''}`
  let causeLine
  if (cause === 'tp') causeLine = `🎉 TP ga tegib yopildi · 💲${fmtSignedMoney(p)}💲`
  else if (cause === 'sl') causeLine = `🤬 SL ga tegib yopildi · 🩸 ${fmtMoney(p)}💲🩸`
  else if (cause === 'xavfsiz-sl') causeLine = `🛡️ XAVFSIZ → SL ga tegib yopildi · ${money(p)}`
  else if (cause === 'save') causeLine = `🪓 SAVE bosildi · ${money(p)}`
  else if (cause === 'trader') causeLine = `🪓 Treyder yopdi · ${money(p)}`
  else causeLine = `🪓 Qo'lda yopildi · ${money(p)}`
  return [
    head,
    '',
    entryLine,
    '',
    `<b>${causeLine}</b>`,
    '',
    ...(openedAtMs > 0 ? [`📌 Open: ${clockText(openedAtMs, tz)}`] : []),
    `🕐 Close: ${clockText(closedAtMs, tz)}`,
    ...(openedAtMs > 0 ? [`🕛 ${fmtDuration(closedAtMs - openedAtMs)}`] : []),
    '',
    '🔴 BITIM YOPILDI',
  ].join('\n')
}

// Nusxalovchi SL/TP ni o'zi o'zgartirganda.
export function buildOwnStopsText({ symbol, side, sl, tp, manualSl, manualTp, detached }) {
  const d = priceDigits(Number(sl) || Number(tp) || 1)
  const value = (v) => (Number(v) > 0 ? fmtPrice(v, d) : "olib tashlandi")
  const fields = [manualSl ? 'SL' : null, manualTp ? 'TP' : null].filter(Boolean).join(' va ')
  return [
    `✋ Siz ${fields} ni o'zingiz o'zgartirdingiz`,
    `${side === 'SELL' ? '🔴' : '🟢'} ${side} - ${symbol}`,
    ...(manualSl ? [`🛑 SL: ${value(sl)}`] : []),
    ...(manualTp ? [`🎯 TP: ${value(tp)}`] : []),
    '',
    detached
      ? `Endi bu bitimda treyder ${fields} ni o'zgartirsa, sizniki o'zgarmaydi. Treyder bitimni yopsa ham sizniki YOPILMAYDI: SL/TP ga tegguncha yoki o'zingiz yopguncha ochiq turadi.`
      : `Qiymat treydernikiga teng: treyder bitimni yopsa, sizniki ham yopiladi. Treyder ${fields} ni keyin o'zgartirsa, sizniki o'zgarmaydi.`,
    ...(detached && manualSl && !(Number(sl) > 0) ? ["❗ Stop loss yo'q: zarar cheklanmagan."] : []),
    "⚠️ Natijangiz treydernikidan farq qiladi va statistikangizga ta'sir qiladi.",
  ].join('\n')
}

// Treyder yopdi, lekin nusxa o'z SL/TP si sabab ochiq qoldi.
export function buildDetachedText({ symbol, side }) {
  return [
    '🔓 Treyder bitimni yopdi, sizniki OCHIQ qoldi',
    `${side === 'SELL' ? '🔴' : '🟢'} ${side} - ${symbol}`,
    '',
    "Sabab: SL/TP ni o'zingiz o'zgartirgansiz. Bitim SL/TP ga tegguncha yoki o'zingiz yopguncha ochiq turadi (ilova → Portfel yoki MT5).",
  ].join('\n')
}

// Nusxa treyder narxida ochilmay qolganda.
export function buildSkippedText({ symbol, side, traderPrice, price, reason }) {
  const d = priceDigits(Number(traderPrice) || 1)
  const why = reason === 'sl-moved' ? "Kutish paytida treyder SL ni o'zgartirdi."
    : reason === 'closed' ? 'Narx qaytishidan oldin treyder bitimni yopdi.'
      : 'Narx 1 daqiqa ichida treyder narxiga qaytmadi.'
  return [
    "⏭️ Bitim sizda ochilmadi",
    `${side === 'SELL' ? '🔴' : '🟢'} ${side} - ${symbol}`,
    `Treyder narxi: ${fmtPrice(traderPrice, d)}`,
    ...(Number(price) > 0 ? [`Sizning brokeringizda: ${fmtPrice(price, d)}`] : []),
    '',
    why,
    "Sabab: brokerlar narxi (spred) farq qiladi. Farq kam bo'lishi uchun treyder ishlatadigan brokerda hisob oching. Batafsil: ilovadagi «Yordam».",
  ].join('\n')
}

export const NOTE_BROKER_GAP = "ℹ️ Treyder bitimi hali ochiq. Brokerlar narxi (spred) farqi sababli sizniki treyderniki bilan bir xil narx va vaqtda yopilmadi. Treyder ishlatadigan brokerda ishlasangiz, farq kamayadi."
export const NOTE_OWN_STOPS = "✋ Siz o'zgartirgan SL/TP bo'yicha yopildi. Bu natija statistikangizga ta'sir qiladi."

export function buildSaveCaption({ kind, symbol, side, price, money, isCopy, origin }) {
  const d = priceDigits(price)
  const m = Number(money) || 0
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const first = kind === 'xavfsiz'
    ? `🛡️ XAVFSIZ · ${side} - ${esc(symbol)}`
    : `🪓 SAVE · ${side} - ${esc(symbol)}`
  const out = [
    `${first}${isCopy ? ' · 🔁' : ''}${origin ? ' ' + origin : ''}`,
    `🔒 ${fmtPrice(price, d)}`,
    m >= 0 ? `💰 +${fmtMoney(m)}💲` : `🩸 ${fmtMoney(m)}💲🩸`,
  ]
  if (kind === 'save') out.push('', '🔴 BITIM YOPILDI')
  return out.join('\n')
}

export function buildSlChangeCaption({ symbol, side, sl, tp, kind = 'sl', changedAtMs, origin, tz }) {
  const level = kind === 'tp' ? tp : sl
  const d = priceDigits(level)
  const first = kind === 'tp' ? "🎯 TP qo'yildi❗" : kind === 'xavfsiz' ? '🛡️ XAVFSIZ❗' : "🛑 Stop loss qo'yildi❗"
  const levelLine = kind === 'tp' ? `🎯 TP: ${fmtPrice(tp, d)}` : `🔒 SL: ${fmtPrice(sl, d)}`
  return [
    first,
    `${side === 'SELL' ? '🔴' : '🟢'} ${side} - ${escapeHtml(symbol)}${origin ? ' ' + origin : ''}`,
    levelLine,
    `🕐 ${clockText(changedAtMs, tz)}`,
  ].join('\n')
}
