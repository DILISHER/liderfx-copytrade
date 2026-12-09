import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildChartUrl, buildCloseCaption, buildOpenCaption, commandTypeForAction, fmtClock, fmtDuration, isCopyPosition, parseCommandCallback, tradeCaption, tradeKeyboard,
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

test('ochilish bilmasi: BUY o‘rtada, TP/SL/ENTRY tartibida, HH:MM', () => {
  const cap = buildOpenCaption({ symbol: 'XAUUSD', side: 'BUY', volume: 0.2, entry: 2650.12, sl: 2640, tp: 2680, openedAtMs: 1733700000000, isCopy: false })
  const lines = cap.split('\n')
  assert.match(lines[0], /^🟢 BUY · XAUUSD/)
  assert.match(lines[1], /^🎯 TP: 2680\.00$/)
  assert.match(lines[2], /^🛑 SL: 2640\.00$/)
  assert.match(lines[3], /^📊 ENTRY: 2650\.12$/)
  assert.match(lines[4], /^📌 \d{2}:\d{2}$/)
})

test('yopilish TP: 🎉 va 💲 foyda, 🪓 vaqt, 🕰️ davomiylik — Ozgarishlarsiz', () => {
  const cap = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.095, profit: 200,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, reason: 'TP ga yetdi', isCopy: true,
  })
  assert.match(cap, /^🎉 TP · 💲 \+200\.00 💲$/m)
  assert.match(cap, /📊 ENTRY: 1\.08500 → 1\.09500/)
  assert.match(cap, /🪓 \d{2}:\d{2}/)
  assert.match(cap, /🕰️ 1 soat 15 daqiqa/)
  assert.doesNotMatch(cap, /O‘zgarishlar/)
})

test('yopilish SL: 🤬 va 🩸 zarar, SELL qizil', () => {
  const cap = buildCloseCaption({
    symbol: 'XAUUSD', side: 'SELL', volume: 0.2, entry: 2650.12, closePrice: 2662.05, profit: -238.6,
    openedAtMs: 1733700000000, closedAtMs: 1733702100000, reason: 'SL ga tegdi', isCopy: false,
  })
  assert.match(cap, /^🤬 SL · 🩸 -238\.60 🩸$/m)
  assert.match(cap, /^🔴 SELL · XAUUSD/m)
  assert.match(cap, /🕰️ 35 daqiqa/)
})
