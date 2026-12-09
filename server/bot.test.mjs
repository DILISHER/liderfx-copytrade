import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildChartUrl, buildCloseCaption, buildOpenCaption, buildSaveCaption, commandTypeForAction, fmtClock, fmtDuration, isCopyPosition, parseCommandCallback, tradeCaption, tradeKeyboard,
} from './bot.mjs'

const ID = '123e4567-e89b-12d3-a456-426614174000'

test('callback parse: close va be', () => {
  assert.deepEqual(parseCommandCallback(`lf:close:${ID}`), { action: 'close', accountId: ID })
  assert.deepEqual(parseCommandCallback(`lf:be:${ID}`), { action: 'be', accountId: ID })
  assert.equal(commandTypeForAction('close'), 'close_all')
  assert.equal(commandTypeForAction('be'), 'breakeven')
})

test('callback parse: noto‘g‘ri ma’lumot rad etiladi', () => {
  assert.equal(parseCommandCallback('lf:close:short'), null)
  assert.equal(parseCommandCallback('other:close:' + ID), null)
  assert.equal(parseCommandCallback(''), null)
  assert.equal(parseCommandCallback(undefined), null)
})

test('tugmalar: treyderda SAVE+XAVFSIZ, followerda faqat SAVE', () => {
  const trader = tradeKeyboard(ID, 'trader').inline_keyboard[0]
  assert.equal(trader.length, 2)
  assert.match(trader[0].text, /SAVE/)
  assert.match(trader[1].text, /XAVFSIZ/)
  const copier = tradeKeyboard(ID, 'copier').inline_keyboard[0]
  assert.equal(copier.length, 1)
  assert.match(copier[0].text, /SAVE/)
})

test('grafik URL: SL/TP/Entry chiziqlari bor, 0 bo‘lsa tushirib qoldiriladi', () => {
  const url = buildChartUrl({ symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, current: 1.087, sl: 1.08, tp: 1.095 })
  assert.match(url, /^https:\/\/quickchart\.io\/chart\?c=/)
  const config = JSON.parse(new URL(url).searchParams.get('c'))
  const labels = config.data.datasets.map((d) => d.label)
  assert.ok(labels.includes('SL 1.08'))
  assert.ok(labels.includes('TP 1.095'))
  assert.ok(labels.includes('Entry 1.085'))
  const noStops = JSON.parse(new URL(buildChartUrl({ symbol: 'X', side: 'SELL', volume: 1, entry: 10, current: 9, sl: 0, tp: 0 })).searchParams.get('c'))
  assert.equal(noStops.data.datasets.length, 2) // faqat Narx + Entry
})

test('nusxa pozitsiya aniqlash (magic yoki LF: izoh)', () => {
  assert.equal(isCopyPosition({ magic: 770077, comment: '' }), true)
  assert.equal(isCopyPosition({ magic: 0, comment: 'LF:12345' }), true)
  assert.equal(isCopyPosition({ magic: 0, comment: '' }), false)
})

test('caption: ochilish/SL/TP/suzuvchi, stopsizda SL/TP chiqmaydi', () => {
  const cap = tradeCaption({ symbol: 'US30.cash', side: 'SELL', volume: 0.1, entry: 46000, current: 45987, sl: 46100, tp: 45700, profit: -12.3, isCopy: true })
  assert.match(cap, /US30\.cash · SELL · 0\.1 lot · nusxa/)
  assert.match(cap, /Ochilish: 46000/)
  assert.match(cap, /SL: 46100/)
  assert.match(cap, /TP: 45700/)
  assert.match(cap, /Suzuvchi: -12\.3/)
  const plain = tradeCaption({ symbol: 'EURUSD', side: 'BUY', volume: 1, entry: 1.085, current: 1.086, sl: 0, tp: 0, profit: 10, isCopy: false })
  assert.doesNotMatch(plain, /SL:/)
  assert.doesNotMatch(plain, /TP:/)
})

test('haqiqiy M1 grafik: Close/High/Low va HH:MM yorliqlar', () => {
  const candles = [[1733700000, 1.08, 1.09, 1.07, 1.085], [1733700060, 1.085, 1.095, 1.08, 1.09]]
  const url = buildChartUrl({ symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, current: 1.09, sl: 1.08, tp: 1.095 }, candles)
  const config = JSON.parse(new URL(url).searchParams.get('c'))
  const labels = config.data.datasets.map((d) => d.label)
  assert.ok(labels.includes('Close · M1'))
  assert.ok(labels.includes('High'))
  assert.ok(labels.includes('Low'))
  assert.equal(config.data.labels.length, 2)
  assert.match(config.data.labels[0], /^\d{2}:\d{2}$/)
  assert.match(config.options.plugins.title.text, /M1/)
})

test('ochilish: SELL qator, ENTRY/Lot, bo‘sh qator, TP (+kutilgan), SL (-kutilgan), Open', () => {
  const cap = buildOpenCaption({
    symbol: 'XAUUSD', side: 'SELL', volume: 0.2, entry: 2650.12, sl: 2652.12, tp: 2647.12,
    openedAtMs: 1733700000000, isCopy: false, tpExpProfit: 600, slExpLoss: 400,
  })
  const lines = cap.split('\n')
  assert.equal(lines[0], '🔴 SELL - XAUUSD')
  assert.equal(lines[1], '')
  assert.equal(lines[2], '📊 ENTRY- 2650.12')
  assert.equal(lines[3], '🎰 Lot - 0.2')
  assert.equal(lines[4], '')
  assert.equal(lines[5], '🎯 TP: 2647.12  +600💲')
  assert.equal(lines[6], '🛑 SL: 2652.12  -400💲')
  assert.match(lines[7], /^🕔 Open: \d{2}:\d{2}$/)
})

test('yopilish SL: 🤬🩸 zarar, TP potensiali, Open/Close va 🕛 davomiylik', () => {
  const cap = buildCloseCaption({
    symbol: 'XAUUSD', side: 'SELL', volume: 0.2, entry: 2650.12, closePrice: 2662.05, profit: -238.6,
    openedAtMs: 1733700000000, closedAtMs: 1733702100000, cause: 'sl', isCopy: false,
    tp: 2620, sl: 2662, tpExpProfit: 602.4, slExpLoss: 238.6,
  })
  const lines = cap.split('\n')
  assert.equal(lines[0], '🔴 SELL - XAUUSD')
  assert.equal(lines[1], '')
  assert.equal(lines[2], '📊 ENTRY: 2650.12 - 2662.05')
  assert.equal(lines[3], '🤬 SL - 🩸 -238.60💲🩸')
  assert.equal(lines[4], '🎯 TP - 💲+602.40💲')
  assert.match(lines[5], /^📌 Open: \d{2}:\d{2}$/)
  assert.match(lines[6], /^🕐 Close: \d{2}:\d{2}$/)
  assert.equal(lines[7], '🕛 35 daqiqa')
  assert.doesNotMatch(cap, /O‘zgarishlar/)
})

test('yopilish TP/SAVE/XAVFSIZ sabablari', () => {
  const tp = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.095, profit: 200,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'tp', isCopy: false,
    tp: 1.095, sl: 1.08, tpExpProfit: 200, slExpLoss: 100,
  })
  assert.equal(tp.split('\n')[3], '🎉 TP - 💲+200💲')
  assert.match(tp, /🛑 SL - 🩸 -100💲🩸/)
  const save = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.0875, profit: 50,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'save', isCopy: false,
    tp: 1.095, sl: 1.08, tpExpProfit: 200, slExpLoss: 100,
  })
  assert.equal(save.split('\n')[3], '🪓 SAVE - 💰 +50💲')
  const xav = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.0862, profit: 24,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'xavfsiz-sl', isCopy: false,
    tp: 1.095, sl: 1.0862, tpExpProfit: 200, slExpLoss: 100,
  })
  assert.equal(xav.split('\n')[3], '🛡️ XAVFSIZ → SL - 💰 +24💲')
})

test('vaqt/davomiylik formatlari (HH:MM, xabar vaqtidek)', () => {
  assert.match(fmtClock(1733700000000), /^\d{2}:\d{2}$/)
  assert.equal(fmtDuration(0), '0 soniya')
  assert.equal(fmtDuration(3661000), '1 soat 1 daqiqa 1 soniya')
  assert.equal(fmtDuration(4500000), '1 soat 15 daqiqa')
})

test('SAVE/XAVFSIZ minimal caption: bitim, narx, saqlangan pul', () => {
  const xav = buildSaveCaption({ kind: 'xavfsiz', symbol: 'XAUUSD', side: 'SELL', price: 2648, money: 42.4, isCopy: false })
  assert.equal(xav, '🛡️ XAVFSIZ · SELL - XAUUSD\n🔒 2648.00\n💰 +42.40💲')
  const save = buildSaveCaption({ kind: 'save', symbol: 'XAUUSD', side: 'SELL', price: 2641.28, money: 176.8, isCopy: true })
  assert.match(save, /^🪓 SAVE · SELL - XAUUSD · 🔁$/m)
  assert.match(save, /🔒 2641\.28/)
  assert.match(save, /💰 \+176\.80💲/)
  const loss = buildSaveCaption({ kind: 'save', symbol: 'EURUSD', side: 'BUY', price: 1.08, money: -30, isCopy: false })
  assert.match(loss, /🩸 -30💲🩸/)
})

test('origin emoji: treyder bitimi 🤖, follower qo‘lda ochgani 🙋', () => {
  const robot = buildOpenCaption({
    symbol: 'XAUUSD', side: 'SELL', volume: 0.2, entry: 2650.12, sl: 2662, tp: 2620,
    openedAtMs: 1733700000000, isCopy: true, tpExpProfit: 602.4, slExpLoss: 237.6, origin: '🤖',
  })
  assert.match(robot.split('\n')[0], /🤖$/)
  const human = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.1, entry: 1.085, closePrice: 1.0875, profit: 25,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'manual', isCopy: false,
    tp: 1.095, sl: 1.08, tpExpProfit: 100, slExpLoss: 50, origin: '🙋',
  })
  assert.match(human, /🙋$/m)
  const save = buildSaveCaption({ kind: 'save', symbol: 'XAUUSD', side: 'SELL', price: 2641.28, money: 176.8, isCopy: true, origin: '🤖' })
  assert.match(save.split('\n')[0], /🤖$/)
})
