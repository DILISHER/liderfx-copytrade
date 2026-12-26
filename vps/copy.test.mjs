import test from 'node:test'
import assert from 'node:assert/strict'
import { planActions, copyLot, roundLot, commentFor, traderTicketFromComment, translateStop, COPY_MAGIC, currencyFactor, normalizeBalance, followsTrader, entryLimit, followStops, newStopState , planFollower } from './copy.mjs'

test('roundLot: qadam va chegaralar', () => {
  assert.equal(roundLot(0.014), 0.01)
  assert.equal(roundLot(0.016), 0.02)
  assert.equal(roundLot(0), 0.01)
  assert.equal(roundLot(99, 0.01, 0.01, 5), 5)
})

test('copyLot: balansga proporsional', () => {
  // treyder 10 000, follower 2 000 -> 0.10 * 0.2 = 0.02
  assert.equal(copyLot(0.1, 10000, 2000), 0.02)
  // follower katta -> 0.10 * 2 = 0.20
  assert.equal(copyLot(0.1, 10000, 20000), 0.2)
  // fixedLot ustuvor
  assert.equal(copyLot(0.1, 10000, 2000, { fixedLot: 0.05 }), 0.05)
  // multiplier
  assert.equal(copyLot(0.1, 10000, 2000, { multiplier: 2 }), 0.2)
  // belgilangan lot
  assert.equal(copyLot(0.25, 10000, 2000, { mode: 'fixed', value: 0.07 }), 0.07)
  // treyder lotining foizi
  assert.equal(copyLot(0.3, 10000, 2000, { mode: 'percent', value: 50 }), 0.15)
  assert.equal(copyLot(0.3, 10000, 2000, { mode: 'percent', value: 100 }), 0.3)
  // shaxsiy maksimal lot chegarasi
  assert.equal(copyLot(0.1, 1000, 100000, { max: 2 }), 2)
})

test('comment: ticket qaytadi', () => {
  assert.equal(commentFor(123456), 'LF:123456')
  assert.equal(traderTicketFromComment('LF:123456'), 123456)
  assert.equal(traderTicketFromComment('boshqa'), null)
  assert.equal(traderTicketFromComment(''), null)
})

const traderPos = (ticket, over = {}) => ({
  ticket, symbol: 'EURUSD', type: 0, volume: 0.1, price_open: 1.1,
  sl: 1.09, tp: 1.12, magic: 0, comment: '', ...over,
})

test('planActions: yangi pozitsiya -> open', () => {
  const actions = planActions([traderPos(1001)], [], { traderBalance: 10000, followerBalance: 5000 })
  assert.equal(actions.length, 1)
  assert.equal(actions[0].type, 'open')
  assert.equal(actions[0].volume, 0.05)
  assert.equal(actions[0].comment, 'LF:1001')
})

test('planActions: mavjud nusxa -> takror open yoq', () => {
  const follower = [{ ticket: 9001, symbol: 'EURUSD', comment: 'LF:1001', sl: 1.09, tp: 1.12 }]
  const actions = planActions([traderPos(1001)], follower, {})
  assert.equal(actions.length, 0)
})

test('planActions: SL/TP ozgardi -> modify', () => {
  const follower = [{ ticket: 9001, symbol: 'EURUSD', comment: 'LF:1001', sl: 1.09, tp: 1.12 }]
  const actions = planActions([traderPos(1001, { sl: 1.085, tp: 1.15 })], follower, {})
  assert.equal(actions.length, 1)
  assert.equal(actions[0].type, 'modify')
  assert.equal(actions[0].sl, 1.085)
  assert.equal(actions[0].tp, 1.15)
})

test('planActions: treyder yopdi -> close', () => {
  const follower = [{ ticket: 9001, symbol: 'EURUSD', comment: 'LF:1001', sl: 1.09, tp: 1.12 }]
  const actions = planActions([], follower, {})
  assert.equal(actions.length, 1)
  assert.equal(actions[0].type, 'close')
  assert.equal(actions[0].followerTicket, 9001)
})

test('planActions: oz magicli pozitsiya kopyalanmaydi', () => {
  const actions = planActions([traderPos(1001, { magic: COPY_MAGIC })], [], {})
  assert.equal(actions.length, 0)
})

test('planActions: ikki treyder pozitsiyasi', () => {
  const positions = [traderPos(1), traderPos(2, { symbol: 'XAUUSD', type: 1 })]
  const actions = planActions(positions, [], { traderBalance: 1000, followerBalance: 1000 })
  assert.equal(actions.length, 2)
  assert.equal(actions[0].volume, 0.1)
  assert.equal(actions[1].side, 'sell')
})

test('translateStop: indeks shkalasi farq qilsa ham SL nisbati saqlanadi', () => {
  // treyder US30 = 39000, SL 38800 (200 punkt past). follower quote 3900 (10x kichik).
  assert.equal(translateStop(38800, 39000, 3900), 3880)
  // oddiy holat: EURUSD ikkala brokerda bir xil
  assert.equal(translateStop(1.09, 1.1, 1.1), 1.09)
  // SL yo'q
  assert.equal(translateStop(0, 1.1, 1.1), 0)
})

test('planActions: turli broker narxida modify follower narxiga o‘giriladi', () => {
  const trader = [traderPos(1001, { symbol: 'US30', price_open: 39000, sl: 38800, tp: 39400 })]
  const follower = [{ ticket: 9001, symbol: 'US30.cash', comment: 'LF:1001', price_open: 3900, sl: 3880, tp: 3940 }]
  const actions = planActions(trader, follower, {})
  assert.equal(actions.length, 0)
})

test('planActions: follower o‘zi yopgan bitim (blocked) qayta ochilmaydi', () => {
  const actions = planActions([traderPos(1001), traderPos(1002)], [], { blockedTickets: new Set([1001]) })
  assert.equal(actions.length, 1)
  assert.equal(actions[0].traderTicket, 1002)
  assert.equal(actions[0].type, 'open')
})

test('translateStop: bir xil shkalada narx aynan qoladi (siljimasdan)', () => {
  assert.equal(translateStop(1.08, 1.1, 1.1002), 1.08)
  assert.equal(translateStop(2662, 2650.12, 2649.9), 2662)
  // Shkala 10x farq qilsa nisbat saqlanadi
  assert.equal(translateStop(38800, 39000, 3900), 3880)
})

test('currencyFactor: cent va asosiy valyutalar', () => {
  assert.equal(currencyFactor('USD'), 1)
  assert.equal(currencyFactor('USC'), 0.01)
  assert.equal(currencyFactor('EUR'), 1.08)
  assert.equal(currencyFactor('EUC'), 0.0108)
  assert.equal(currencyFactor('JPY'), 0.0066)
  assert.equal(currencyFactor(null), 1)
  assert.equal(currencyFactor('XXX'), 1)
})

test('normalizeBalance: proporsional lot cent hisobda 100x emas, teng chiqadi', () => {
  assert.equal(normalizeBalance(5000000, 'USC'), 50000)
  assert.equal(normalizeBalance(10000, 'EUR'), 10800)
  const lot = copyLot(1.0, normalizeBalance(50000, 'USD'), normalizeBalance(5000000, 'USC'), {})
  assert.equal(lot, 1)
})

test('followsTrader: bo‘sh ro‘yxat = hammasi, aks holda faqat tanlanganlar', () => {
  assert.equal(followsTrader({}, 't1'), true)
  assert.equal(followsTrader({ followTraderIds: [] }, 't1'), true)
  assert.equal(followsTrader({ followTraderIds: ['t1'] }, 't1'), true)
  assert.equal(followsTrader({ followTraderIds: ['t1'] }, 't2'), false)
})

test('close_one faqat o‘sha nusxa bitimni tanlaydi', async () => {
  const { commandTargets } = await import('./copy.mjs')
  const list = [{ ticket: 1, comment: 'LF:11', magic: 0 }, { ticket: 2, comment: 'LF:22', magic: 0 }, { ticket: 3, comment: '', magic: 0 }]
  const pick = (command) => commandTargets(list, command).map((p) => p.ticket)
  assert.deepEqual(pick({ type: 'close_one', ticket: 2, role: 'copier' }), [2])
  assert.deepEqual(pick({ type: 'close_one', ticket: 3, role: 'copier' }), [])
  assert.deepEqual(pick({ type: 'close_all', role: 'copier' }), [1, 2])
})

test('entryLimit: oltinda 3000 -> 3002; kutish paytida treyder narxining o‘zi', () => {
  assert.equal(entryLimit('buy', 3000), 3002)
  assert.equal(entryLimit('sell', 3000), 2998)
  assert.equal(entryLimit('buy', 3000, true), 3000)
})

test('followStops: faqat treyder o‘zgartirganda modify, qo‘lda o‘zgartirilgani saqlanadi', () => {
  const trader = { price_open: 3000, sl: 2990, tp: 3020 }
  const copy = { price_open: 3001, sl: 2990, tp: 3020 }
  let r = followStops(newStopState(2990, 3020), trader, copy, 1000)
  assert.equal(r.modify, null)
  // Foydalanuvchi SL ni o'zgartirdi: qaytarilmaydi.
  r = followStops(r.state, trader, { ...copy, sl: 2995 }, 9000)
  assert.equal(r.state.manualSl, true)
  assert.equal(r.modify, null)
  // Treyder ikkalasini surdi: faqat TP yangilanadi.
  r = followStops(r.state, { ...trader, sl: 2993, tp: 3030 }, { ...copy, sl: 2995 }, 10000)
  assert.deepEqual([r.modify.sl, r.modify.tp], [2995, 3030])
})

test('followStops: broker SL ni yaxlitlagan yoki surgan bo‘lsa, qayta-qayta modify qilinmaydi', () => {
  const trader = { price_open: 3000, sl: 2990, tp: 3020 }
  const copy = { price_open: 3001, sl: 2989.5, tp: 3020 }
  let r = followStops(newStopState(2990, 3020), trader, copy, 1000)
  r = followStops(r.state, trader, copy, 9000)
  assert.equal(r.modify, null)
  assert.equal(r.state.manualSl, false)
})

test('o‘z SL/TP li nusxa treyder yopganda yopilmaydi; teng yoki tegilmagan bo‘lsa yopiladi', () => {
  const trader = { id: 't', ready: true, balance: 1000, positions: [{ ticket: 11, symbol: 'XAUUSD', type: 0, volume: 0.1, price_open: 3000, sl: 2990, tp: 3020 }] }
  const copy = { ticket: 99, symbol: 'XAUUSD', type: 0, volume: 0.1, price_open: 3000, sl: 2990, tp: 3020, comment: 'LF:11' }
  const run = (changed, now) => {
    const stops = new Map(); const ownerOf = new Map()
    const ctx = () => ({ stops, ownerOf, followerBalance: 1000 })
    planFollower([trader], [copy], { ...ctx(), now: 1000 })
    planFollower([trader], [{ ...copy, ...changed }], { ...ctx(), now })
    return planFollower([{ ...trader, positions: [] }], [{ ...copy, ...changed }], { ...ctx(), now: now + 1000 }).map((a) => a.type)
  }
  assert.deepEqual(run({}, 9000), ['close'])
  assert.deepEqual(run({ sl: 2980 }, 9000), ['detached'])
  assert.deepEqual(run({ sl: 0 }, 9000), ['detached'])
  assert.deepEqual(run({ tp: 3050 }, 9000), ['detached'])
  // Obunadan chiqilsa (egasi ro‘yxatda yo‘q) nusxa yopiladi.
  const stops = new Map([[11, { detached: true }]])
  const out = planFollower([{ id: 'x', ready: true, balance: 1, positions: [] }], [copy], { stops, ownerOf: new Map([[11, 't']]) })
  assert.deepEqual(out.map((a) => a.type), ['close'])
})

test('kirish chegarasi: kriptoda 0,2%, oltinda 0,067%', () => {
  assert.equal(entryLimit('buy', 3000, false, 'XAUUSDm'), 3002)
  assert.equal(entryLimit('buy', 50000, false, 'BTCUSD'), 50100)
  assert.equal(entryLimit('sell', 50000, false, 'BTCUSDm'), 49900)
  assert.equal(entryLimit('buy', 50000, true, 'BTCUSD'), 50000)
})
