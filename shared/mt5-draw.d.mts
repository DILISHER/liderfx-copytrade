export interface Mt5Theme { bg: string; up: string; down: string; upBody: string; downBody: string }
export interface Mt5Row { ts: number; o: number; h: number; l: number; c: number; s?: number }
export const DEFAULT_THEME: Mt5Theme
export function isLight(hex: string): boolean
export function drawMt5Chart(ctx: CanvasRenderingContext2D, options: {
  height: number; rows: Mt5Row[]; symbol: string; side: string; volume: number
  entry: number; sl: number; tp: number; price: number; theme?: Mt5Theme | null; now?: number; openTime?: number; tsShift?: number; slMoney?: number | null; tpMoney?: number | null; currency?: string | null; font?: (size: number, weight: number) => string
}): void
export function timeframeOf(rows: Mt5Row[]): number
export function brokerShiftSec(lastTs: number, nowMs?: number, tf?: number): number | null
export function moneyAt(input: {
  symbol: string; side: string; volume: number; entry: number; level: number
  current: number; profit: number; contract: number; currency?: string | null
}): number | null
