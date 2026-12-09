// Telegram bot yordamchilari: grafik-vijdet URLsi, inline tugmalar, callback parsing.
// Sof funksiyalar — tarmoqqa chiqmaydi, unit test bilan tekshiriladi.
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
    rows.push({ ts, o, h, l, c })
  }
  return rows
}

function fmtMinute(ts) {
  const date = new Date(ts * 1000)
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(11, 16) : ''
}

// Haqiqiy M1 (1 minutlik) shamlar grafigi: Yopilish chizig'i + High/Low + Entry/SL/TP.
export function realChartConfig(trade, rows) {
  const labels = rows.map((row) => fmtMinute(row.ts))
  const flat = (value) => rows.map(() => value)
  const datasets = [
    { label: 'High', data: rows.map((row) => row.h), borderColor: 'rgba(37,99,235,0.35)', borderWidth: 1, pointRadius: 0, fill: false },
    { label: 'Low', data: rows.map((row) => row.l), borderColor: 'rgba(37,99,235,0.35)', borderWidth: 1, pointRadius: 0, fill: false },
    {
      label: 'Close · M1', data: rows.map((row) => row.c), borderColor: '#2563eb',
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
        title: { display: true, text: `${trade.symbol} · M1 · ${trade.side} · ${trade.volume} lot` },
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

const clockFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function fmtClock(ms) {
  const date = new Date(Number(ms))
  return Number.isFinite(date.getTime()) ? clockFmt.format(date) : '--:--'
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

export function buildOpenCaption({ symbol, side, volume, entry, sl, tp, openedAtMs, isCopy }) {
  const d = priceDigits(entry)
  const lines = [
    `${side === 'SELL' ? '🔴' : '🟢'} ${side} · ${symbol}`,
    `📊 ENTRY: ${fmtPrice(entry, d)} · ${volume} lot${isCopy ? ' · 🔁 nusxa' : ''}`,
    '',
  ]
  if (Number(tp) > 0) lines.push(`🎯 TP: ${fmtPrice(tp, d)}`)
  if (Number(sl) > 0) lines.push(`🛑 SL: ${fmtPrice(sl, d)}`)
  lines.push(`📌 Open: ${fmtClock(openedAtMs)}`)
  return lines.join('\n')
}

export function buildCloseCaption({ symbol, side, volume, entry, closePrice, profit, openedAtMs, closedAtMs, cause, isCopy }) {
  const d = priceDigits(entry)
  const p = Number(profit) || 0
  const signed = `${p >= 0 ? '+' : ''}${p.toFixed(2)}`
  const head = `${side === 'SELL' ? '🔴' : '🟢'} ${side} · ${symbol}`
  const entryLine = `📊 ENTRY: ${fmtPrice(entry, d)} → ${fmtPrice(closePrice, d)}`
  const timeLine = `📌 Open: ${fmtClock(openedAtMs)} → Close: ${fmtClock(closedAtMs)} · 🕰️ ${fmtDuration(closedAtMs - openedAtMs)}`
  let firstLine
  if (cause === 'tp') firstLine = `🎉 TP · 💲 ${signed} 💲`
  else if (cause === 'sl') firstLine = `🤬 SL · 🩸 ${p.toFixed(2)} 🩸`
  else if (cause === 'xavfsiz-sl') firstLine = `🛡️ XAVFSIZ → SL · ${p >= 0 ? '💰 +' : '🩸 '}${p.toFixed(2)}`
  else if (cause === 'save') firstLine = `🪓 SAVE bosildi · ${p >= 0 ? '💰 +' : '🩸 '}${p.toFixed(2)}`
  else if (cause === 'trader') firstLine = `🪓 Treyder yopdi · ${p >= 0 ? '💰 +' : '🩸 '}${p.toFixed(2)}`
  else firstLine = `🪓 Yopildi: ${fmtClock(closedAtMs)} · ${p >= 0 ? '💰 +' : '🩸 '}${p.toFixed(2)}`
  return [firstLine, head, entryLine, timeLine].join('\n')
}
