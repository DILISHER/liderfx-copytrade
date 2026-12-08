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

// Grafik-vijdet: ochilish narxidan joriy narxgacha chiziq + SL/TP/Entry gorizontal chiziqlari.
// Telegram sendPhoto shu URLni o'zi yuklaydi (server PNGni proksilamaydi).
export function buildChartUrl({ symbol, side, volume, entry, current, sl, tp }) {
  const num = (value) => { const n = Number(value); return Number.isFinite(n) ? n : 0 }
  const entryN = num(entry)
  const currentN = num(current) || entryN
  const slN = num(sl)
  const tpN = num(tp)
  const datasets = [
    {
      label: 'Narx', data: [entryN, currentN], borderColor: '#2563eb',
      backgroundColor: 'rgba(37,99,235,0.18)', fill: true, tension: 0, pointRadius: 4,
    },
  ]
  if (slN > 0) datasets.push({ label: `SL ${slN}`, data: [slN, slN], borderColor: '#dc2626', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (tpN > 0) datasets.push({ label: `TP ${tpN}`, data: [tpN, tpN], borderColor: '#16a34a', borderDash: [7, 5], fill: false, pointRadius: 0 })
  datasets.push({ label: `Entry ${entryN}`, data: [entryN, entryN], borderColor: '#111827', borderDash: [2, 3], fill: false, pointRadius: 0 })
  const config = {
    type: 'line',
    data: { labels: ['Ochilish', 'Hozir'], datasets },
    options: {
      plugins: {
        title: { display: true, text: `${symbol} · ${side} · ${volume} lot` },
        legend: { labels: { boxWidth: 12 } },
      },
      scales: { y: { title: { display: true, text: String(symbol) } } },
    },
  }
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
