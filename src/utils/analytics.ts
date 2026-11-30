import type { Trader } from '../types'

export type Period = 7 | 30 | 90
export type DnaMetric = { label: string; value: string; score: number }

/** Treyderning o'tgan egrisi asosida "agar kopiyalagan bo'lsam" simulyatsiyasi. */
export function whatIf(trader: Trader, amount: number, period: Period) {
  let series = trader.equity
  if (period === 7) {
    series = trader.equity.slice(-7)
  } else if (period === 90) {
    const daily = (trader.equity[trader.equity.length - 1] - trader.equity[0]) / (trader.equity.length - 1)
    const last = trader.equity[trader.equity.length - 1]
    series = [...trader.equity, ...Array.from({ length: 60 }, (_, i) => +(last + daily * (i + 1)).toFixed(2))]
  }

  const start = series[0]
  const values = series.map((v) => +((amount * v) / start).toFixed(2))
  const final = values[values.length - 1]
  const pnl = +(final - amount).toFixed(2)
  return { values, final, pnl, pnlPct: +((pnl / amount) * 100).toFixed(1) }
}

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/** Treyder xulq-atvorining "barmoq izi". */
export function traderDna(t: Trader): DnaMetric[] {
  return [
    { label: 'Barqarorlik', value: `${t.winRate}%`, score: clamp(t.winRate) },
    { label: 'Xavf nazorati', value: `-${t.maxDrawdown}%`, score: clamp(100 - t.maxDrawdown * 3.5) },
    { label: 'Faollik', value: `${t.tradesCount} savdo`, score: clamp(t.tradesCount / 12) },
    { label: 'Daromad kuchi', value: `${t.roi30d > 0 ? '+' : ''}${t.roi30d}%`, score: clamp(t.roi30d * 3.5) },
    { label: 'Kenglik', value: `${t.specialties.length} yo‘nalish`, score: clamp(t.positions.length * 18 + t.specialties.length * 12) },
  ]
}

export function dnaType(t: Trader): { emoji: string; name: string; desc: string } {
  if (t.risk === 'high') {
    return { emoji: '🔥', name: 'Daredevil', desc: 'Keskin harakatlar va yuqori leverage. Tez daromad, tez xavf.' }
  }
  if (t.winRate >= 70 && t.risk === 'low') {
    return { emoji: '🎯', name: 'Sniper', desc: 'Kam, ammo aniq savdolar. Barqarorlik uning asosiy quroli.' }
  }
  if (t.tradesCount >= 800) {
    return { emoji: '⚡', name: 'Sprinter', desc: 'Kun ichida yuzlab kichik savdolar. Ritm va tezlik ustasi.' }
  }
  return { emoji: '🧭', name: 'Navigator', desc: 'Muvozanatli yondashuv: xavf, vaqt va daromad o‘rtasida izchil harakat.' }
}
