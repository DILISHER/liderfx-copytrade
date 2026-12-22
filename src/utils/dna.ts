import type { Trader } from '../types'

export const DNA_AXES = ['Risk', 'Faollik', 'Sabr', 'Diversifikatsiya', 'Intizom', 'Barqarorlik']

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))

// Treyder tomoni faqat savdo tarixidan hisoblanadi; ma'lumot yetmasa null.
export function traderAxes(t: Trader): number[] | null {
  if (!t.tradesCount || t.avgHoldHours == null || t.slPct == null) return null
  const symbols = new Set([...t.trades, ...t.positions].map((x) => x.symbol)).size
  return [t.maxDrawdown * 3.5, t.tradesCount / 12, (t.avgHoldHours / 48) * 100, symbols * 20, t.slPct, t.winRate].map(clamp)
}

// Follower tomoni: o'zi xohlagan uslubni o'zi tanlaydi (tartib DNA_AXES bilan bir xil).
export const DNA_QUESTIONS: { q: string; options: [string, string, string] }[] = [
  { q: 'Qancha riskka tayyorsiz?', options: ['Kam', 'O‘rta', 'Yuqori'] },
  { q: 'Bitimlar qanchalik tez-tez bo‘lsin?', options: ['Kam', 'O‘rta', 'Ko‘p'] },
  { q: 'Bitim qancha ochiq tursin?', options: ['Bir necha soat', '1 kun', 'Bir necha kun'] },
  { q: 'Nechta juftlikda savdo qilsin?', options: ['1–2', '3', '4 va ko‘p'] },
  { q: 'Stop-loss qanchalik muhim?', options: ['Muhim emas', 'Muhim', 'Har doim'] },
  { q: 'Natija qanchalik barqaror bo‘lsin?', options: ['Farqi yo‘q', 'O‘rtacha', 'Juda barqaror'] },
]
const LEVELS = [25, 55, 85]

const KEY = 'ct_follower_dna_v1'

export function loadAnswers(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function saveAnswers(answers: number[]) {
  try { localStorage.setItem(KEY, JSON.stringify(answers)) } catch { /* xotira yopiq */ }
}

export function followerAxes(answers: number[]): number[] | null {
  const out = DNA_QUESTIONS.map((_, i) => LEVELS[answers[i]])
  return out.every((v) => v != null) ? out : null
}

export function matchScore(a: number[], b: number[]): number {
  return clamp(100 - a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length)
}
