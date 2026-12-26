import test from 'node:test'
import assert from 'node:assert/strict'
import { computeStats, cleanHistory, monthResult, ratingScore } from './traderStats.mjs'
import { validateProof, parseReviewCallback } from './propProof.mjs'

const t = (openTime, minutes, profit, balance, risk) => ({ symbol: 'EURUSD', openTime, closeTime: openTime + minutes * 60, profit, balance, risk })

test('statistika: uslub, risk, bir vaqtdagi risk, pasayish', () => {
  const s = computeStats(cleanHistory([t(1000, 10, 20, 1000, 10), t(1100, 10, -10, 1000, 20), t(9000, 5, 30, 1000, null)]))
  assert.equal(s.style, 'scalper')
  assert.equal(s.trades, 3)
  assert.equal(s.winRate, 66.7)
  assert.equal(s.avgRisk, 1.5)
  assert.equal(s.maxRisk, 2)
  assert.equal(s.maxOpenRisk, 3)
  assert.equal(s.withSlPct, 67)
  assert.equal(s.maxDrawdown, 1)
  assert.equal(computeStats([t(1, 300, 1, 100, 1)]).style, 'day')
  assert.equal(computeStats([t(1, 3000, 1, 100, 1)]).style, 'swing')
  assert.equal(computeStats([]), null)
  assert.equal(s.curve.length, 3)
  assert.equal(Math.round(s.curve.at(-1)[1] * 10) / 10, s.returnPct)
  assert.equal(s.recent[0].pct, 3)
  assert.deepEqual(s.symbolCounts, [['EURUSD', 3]])
  assert.equal(s.months.length, 1)
})

test('hujjat: majburiy maydonlar va fayl turi tekshiriladi', () => {
  const jpg = { type: 'image/jpeg', data: Buffer.from('ffd8ffe000', 'hex').toString('base64') }
  const good = { firm: 'FTMO', phase: 'funded', accountSize: 10000, certificate: jpg }
  assert.equal(validateProof(good).ok, true)
  assert.equal(validateProof({ ...good, certificate: { type: 'image/jpeg', data: Buffer.from('salom').toString('base64') } }).ok, false)
  assert.equal(validateProof({ ...good, hasPayout: true, payout: 100 }).ok, false)
  assert.equal(validateProof({ ...good, hasPayout: true, payout: 100, payoutProof: jpg }).ok, true)
  assert.deepEqual(parseReviewCallback('prop:ok:abcdefgh'), { approve: true, id: 'abcdefgh' })
  assert.equal(parseReviewCallback('close:1'), null)
})

test('reyting: ko‘proq tasdiqlangan ma’lumot va yaxshi natija — yuqori ball', () => {
  const stats = { trades: 100, returnPct: 20, maxDrawdown: 10 }
  assert.equal(ratingScore(null, []), 0)
  assert.equal(ratingScore(stats, []), 25)
  assert.equal(ratingScore(stats, [{ phase: 'funded', payout: 500 }]), 75)
})

test('yopilish sababi: TP, SL, qo‘lda, robot sanaladi; eski agentda bo‘lim yo‘q', () => {
  const deal = (reason) => ({ ...t(1000, 10, 1, 1000, 1), reason })
  const s = computeStats(cleanHistory([deal(5), deal(5), deal(4), deal(0), deal(1), deal(2), deal(3), deal(6), deal(-1)]))
  assert.deepEqual(s.closes, { tp: 2, sl: 1, manual: 3, robot: 1, stopout: 1, known: 8 })
  assert.equal(computeStats(cleanHistory([t(1000, 10, 1, 1000, 1)])).closes, null)
})

test('oylik reyting: faqat oxirgi tugagan oy va kamida 5 bitim', () => {
  const nov = Date.UTC(2026, 10, 10) / 1000
  const trades = (n) => Array.from({ length: n }, (_, i) => t(nov + i * 1000, 10, 10, 1000, null))
  const now = Date.UTC(2026, 11, 26)
  assert.deepEqual(monthResult(computeStats(trades(5)), now), { month: '2026-11', pct: 5.1, trades: 5 })
  assert.equal(monthResult(computeStats(trades(4)), now), null)
  assert.equal(monthResult(computeStats(trades(5)), Date.UTC(2027, 0, 5)), null)
})
