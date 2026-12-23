import test from 'node:test'
import assert from 'node:assert/strict'
import { computeStats, cleanHistory, ratingScore } from './traderStats.mjs'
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
