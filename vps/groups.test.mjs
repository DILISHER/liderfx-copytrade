import test from 'node:test'
import assert from 'node:assert/strict'
import { planFollower } from './copy.mjs'
import { createSquad, joinSquad, leaveSquad, settlePeriod, squadTotals } from './squad.mjs'
import { validateFollowWeights } from '../server/mt5-accounts.mjs'

const pos = (ticket, extra = {}) => ({ ticket, symbol: 'EURUSD', type: 0, volume: 1, price_open: 1.1, sl: 0, tp: 0, magic: 0, comment: '', ...extra })
const copy = (ticket) => pos(900 + ticket, { magic: 770077, comment: `LF:${ticket}` })
const trader = (id, positions, ready = true) => ({ id, ready, positions, balance: 10000 })
const lot = { step: 0.01, min: 0.01, max: 5 }

test('ikki treyder: bir-birining nusxasi yopilmaydi', () => {
  const actions = planFollower([trader('a', [pos(1)]), trader('b', [pos(2)])], [copy(1), copy(2)], { followerBalance: 10000, lot })
  assert.deepEqual(actions, [])
})

test('treyder yopsa faqat o‘sha nusxa yopiladi', () => {
  const ownerOf = new Map([[1, 'a'], [2, 'b']])
  const actions = planFollower([trader('a', []), trader('b', [pos(2)])], [copy(1), copy(2)], { followerBalance: 10000, lot, ownerOf })
  assert.deepEqual(actions.map((a) => [a.type, a.traderTicket]), [['close', 1]])
})

test('javob bermayotgan treyderning nusxasiga tegilmaydi', () => {
  const traders = [trader('a', [], true), trader('b', [], false)]
  assert.equal(planFollower(traders, [copy(2)], { followerBalance: 10000, lot, ownerOf: new Map([[2, 'b']]) }).length, 0)
  // Egasi noma'lum (agent yangi yongan) — hamma tayyor bo'lmaguncha yopilmaydi.
  assert.equal(planFollower(traders, [copy(2)], { followerBalance: 10000, lot }).length, 0)
})

test('basket 60/40: lot ulushga qarab', () => {
  const actions = planFollower([trader('a', [pos(1)]), trader('b', [pos(2)])], [], { followerBalance: 10000, lot, weights: { a: 60, b: 40 } })
  assert.deepEqual(actions.map((a) => a.volume), [0.6, 0.4])
})

test('basket ulushlari tekshiriladi', () => {
  assert.equal(validateFollowWeights({ 'trader-a-1': 60, 'trader-b-1': 40 }).ok, true)
  assert.equal(validateFollowWeights({}).ok, true)
  assert.equal(validateFollowWeights({ 'trader-a-1': 60, 'trader-b-1': 60 }).ok, false)
  assert.equal(validateFollowWeights({ 'trader-a-1': 0 }).ok, false)
})

test('squad: qo‘shilish qoidalari', () => {
  let squad = createSquad({ traderId: 'a', maxMembers: 2, minBalance: 100 })
  assert.throws(() => joinSquad(squad, { userId: 1, balance: 50 }), /Eng kam/)
  squad = joinSquad(squad, { userId: 1, balance: 100 })
  assert.throws(() => joinSquad(squad, { userId: 1, balance: 500 }), /a’zo/)
  squad = joinSquad(squad, { userId: 2, balance: 900 })
  assert.throws(() => joinSquad(squad, { userId: 3, balance: 900 }), /to‘lgan/)
})

test('squad: foyda o‘ziniki, haq faqat yangi foydadan', () => {
  let squad = createSquad({ traderId: 'a', feePct: 20 })
  squad = joinSquad(squad, { userId: 1, balance: 1000 })
  squad = joinSquad(squad, { userId: 2, balance: 3000 })
  squad = settlePeriod(squad, { 1: 100, 2: 300 }) // foyda
  assert.deepEqual(squad.members.map((m) => m.fees), [20, 60])
  squad = settlePeriod(squad, { 1: -50, 2: -150 }) // zarar: haq yo'q
  assert.deepEqual(squad.members.map((m) => m.fees), [20, 60])
  squad = settlePeriod(squad, { 1: 80, 2: 240 }) // faqat cho'qqidan oshgan 30 va 90 dan
  assert.deepEqual(squad.members.map((m) => m.fees), [26, 78])
  assert.deepEqual(squadTotals(squad), { members: 2, balance: 4416, pnl: 520, fees: 104 })
  const { squad: after, member } = leaveSquad(squad, 1)
  assert.equal(member.balance, 1104)
  assert.equal(after.members.length, 1)
  assert.equal(after.history.at(-1).type, 'leave')
})
