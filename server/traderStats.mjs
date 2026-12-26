// Broker tarixidan treyder statistikasi. Faqat foizlar chiqariladi (pul summasi e'lon qilinmaydi).
const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d)

export function cleanHistory(input) {
  return (Array.isArray(input) ? input : []).slice(-3000).map((d) => ({
    symbol: String(d?.symbol ?? '').slice(0, 20),
    openTime: num(d?.openTime), closeTime: num(d?.closeTime),
    profit: num(d?.profit), balance: num(d?.balance), risk: num(d?.risk), reason: num(d?.reason),
  })).filter((d) => d.symbol && d.openTime > 0 && d.closeTime >= d.openTime && d.profit != null)
}

export function styleOf(medianMinutes) {
  if (medianMinutes == null) return null
  return medianMinutes < 30 ? 'scalper' : medianMinutes < 1440 ? 'day' : 'swing'
}

// MT5 DEAL_REASON kodi -> bitim qanday yopilgani.
const CLOSE_KIND = { 0: 'manual', 1: 'manual', 2: 'manual', 3: 'robot', 4: 'sl', 5: 'tp', 6: 'stopout' }

export function closeCounts(trades) {
  const counts = { tp: 0, sl: 0, manual: 0, robot: 0, stopout: 0 }
  let known = 0
  for (const t of trades) {
    const kind = t.reason == null ? null : CLOSE_KIND[t.reason]
    if (kind) { counts[kind] += 1; known += 1 }
  }
  return known ? { ...counts, known } : null
}

// Oylik reyting: oxirgi tugagan oy (UTC), shu oyda kamida MIN_MONTH_TRADES bitim.
export const MIN_MONTH_TRADES = 5
export function monthResult(stats, now = Date.now()) {
  const d = new Date(now)
  const month = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7)
  const row = stats?.months?.find(([m]) => m === month)
  return row && row[2] >= MIN_MONTH_TRADES ? { month, pct: row[1], trades: row[2] } : null
}

export function computeStats(history) {
  const trades = [...history].sort((a, b) => a.closeTime - b.closeTime)
  if (!trades.length) return null
  const wins = trades.filter((t) => t.profit > 0)
  const gain = wins.reduce((s, t) => s + t.profit, 0)
  const loss = trades.reduce((s, t) => s + Math.min(t.profit, 0), 0)
  const holds = trades.map((t) => (t.closeTime - t.openTime) / 60).sort((a, b) => a - b)
  const mid = Math.floor(holds.length / 2)
  const median = holds.length % 2 ? holds[mid] : (holds[mid - 1] + holds[mid]) / 2

  // Daromad va pasayish bitim foizlaridan: pul kiritish/yechish natijani buzmaydi.
  let equity = 1
  let peak = 1
  let drawdown = 0
  let worst = 0
  for (const t of trades) {
    if (!(t.balance > 0)) continue
    const r = t.profit / t.balance
    worst = Math.min(worst, r)
    equity *= Math.max(0, 1 + r)
    peak = Math.max(peak, equity)
    drawdown = Math.max(drawdown, 1 - equity / peak)
  }

  const risked = trades.filter((t) => t.risk != null && t.risk >= 0 && t.balance > 0)
  const pcts = risked.map((t) => (t.risk / t.balance) * 100)
  // Bir vaqtda ochiq turgan bitimlarning umumiy riski.
  const events = risked.flatMap((t, i) => [[t.openTime, 1, pcts[i]], [t.closeTime, 0, -pcts[i]]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  let open = 0
  let maxOpen = 0
  for (const [, , delta] of events) { open += delta; maxOpen = Math.max(maxOpen, open) }

  const symbols = new Map()
  for (const t of trades) symbols.set(t.symbol, (symbols.get(t.symbol) ?? 0) + 1)

  // Grafiklar uchun: faqat foizlar (pul summasi yo'q).
  const rows = trades.filter((t) => t.balance > 0).map((t) => ({ symbol: t.symbol, time: t.closeTime, r: t.profit / t.balance }))
  let total = 1
  const points = rows.map((x) => [x.time, round(((total *= Math.max(0, 1 + x.r)) - 1) * 100, 2)])
  const step = Math.ceil(points.length / 300) || 1
  const months = new Map()
  for (const x of rows) {
    const key = new Date(x.time * 1000).toISOString().slice(0, 7)
    const [value, count] = months.get(key) ?? [1, 0]
    months.set(key, [value * Math.max(0, 1 + x.r), count + 1])
  }

  return {
    curve: points.filter((_, i) => i % step === 0 || i === points.length - 1),
    months: [...months].slice(-6).map(([month, [v, n]]) => [month, round((v - 1) * 100, 2), n]),
    closes: closeCounts(trades),
    recent: rows.slice(-20).reverse().map((x) => ({ symbol: x.symbol, time: x.time, pct: round(x.r * 100, 2) })),
    symbolCounts: [...symbols].sort((a, b) => b[1] - a[1]).slice(0, 4),
    trades: trades.length,
    since: trades.reduce((m, t) => Math.min(m, t.openTime), Infinity),
    winRate: round((wins.length / trades.length) * 100),
    profitFactor: loss < 0 ? round(gain / -loss, 2) : null,
    returnPct: round((equity - 1) * 100),
    maxDrawdown: round(drawdown * 100),
    worstLoss: round(-worst * 100, 2),
    medianHoldMinutes: Math.round(median),
    style: styleOf(median),
    avgRisk: pcts.length ? round(pcts.reduce((s, v) => s + v, 0) / pcts.length, 2) : null,
    maxRisk: pcts.length ? round(Math.max(...pcts), 2) : null,
    maxOpenRisk: pcts.length ? round(maxOpen, 2) : null,
    withSlPct: Math.round((risked.length / trades.length) * 100),
    symbols: [...symbols].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s]) => s),
  }
}

// Reyting balli (0-100): tasdiqlangan prop natijalari + broker statistikasi.
export function ratingScore(stats, proofs = []) {
  const clamp = (v, max) => Math.max(0, Math.min(Number(v) || 0, max))
  const level = { phase1: 8, phase2: 16, funded: 30 }
  let score = Math.max(0, ...proofs.map((p) => level[p.phase] ?? 0))
  if (proofs.some((p) => Number(p.payout) > 0)) score += 20
  if (stats) {
    score += clamp(stats.trades / 10, 15) + clamp(stats.returnPct * 0.5, 25) + clamp(10 - stats.maxDrawdown * 0.5, 10)
  }
  return Math.round(Math.min(score, 100))
}
