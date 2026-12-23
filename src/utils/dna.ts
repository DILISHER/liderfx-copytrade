import type { Trader } from '../types'

export const DNA_AXES = ['Risk', 'Faollik', 'Sabr', 'Diversifikatsiya', 'Intizom', 'Barqarorlik']

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))

// Treyder tomoni faqat savdo tarixidan hisoblanadi; ma'lumot yetmasa null.
export function traderAxes(t: Trader): number[] | null {
  if (!t.tradesCount || t.avgHoldHours == null || t.slPct == null) return null
  const symbols = new Set([...t.trades, ...t.positions].map((x) => x.symbol)).size
  return [t.maxDrawdown * 3.5, t.tradesCount / 12, (t.avgHoldHours / 48) * 100, symbols * 20, t.slPct, t.winRate].map(clamp)
}
