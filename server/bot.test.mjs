test('ochilish bilmasi: O‘zgartirildi tarixi abzasda, narx va vaqt bilan', () => {
  const abs = buildOpenCaption({
    symbol: 'XAUUSD', side: 'SELL', volume: 0.2, entry: 2650.12, sl: 2662, tp: 2620,
    openedAtMs: 1733700000000, isCopy: false, tpExpProfit: 602.4, slExpLoss: 237.6, origin: '🤖',
    changeHistory: [
      { t: 1733700600000, kind: 'sl', price: 2662 },
      { t: 1733701200000, kind: 'tp', price: 2620 },
      { t: 1733701800000, kind: 'xavfsiz', price: 2648 },
    ],
  })
  const alines = abs.split('\n')
  const ahead = alines.indexOf("✏️ O'zgartirildi:")
  assert.ok(ahead > alines.indexOf('🟢 OCHILDI'))
  assert.equal(alines[ahead + 1], `🛑 SL 2662.00 · ${clockText(1733700600000)}`)
  assert.equal(alines[ahead + 2], `🎯 TP 2620.00 · ${clockText(1733701200000)}`)
  assert.equal(alines[ahead + 3], `🛡️ XAVFSIZ 2648.00 · ${clockText(1733701800000)}`)
  assert.equal(alines.at(-1), `🛡️ XAVFSIZ 2648.00 · ${clockText(1733701800000)}`)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  brokerOffsetMs, buildChartUrl, buildCloseCaption, buildOpenCaption, buildSaveCaption, buildSlChangeCaption, commandTypeForAction, clipCaption, clockText, fmtClock, fmtDuration, isCopyPosition, parseCommandCallback, tradeCaption, tradeKeyboard,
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
  assert.match(lines[7], /^🕔 Open: <tg-time unix="\d+" format="t">\d{2}:\d{2}<\/tg-time>$/)
  assert.equal(lines[8], '')
  assert.equal(lines[9], '🟢 OCHILDI')
})

test('yopilish SL: sabab, ENTRY narxlari, davomiylik — ortiqchasi yo‘q', () => {
  const cap = buildCloseCaption({
    symbol: 'XAUUSD', side: 'SELL', volume: 0.2, entry: 2650.12, closePrice: 2662.05, profit: -238.6,
    openedAtMs: 1733700000000, closedAtMs: 1733702100000, cause: 'sl', isCopy: false,
    tp: 2620, sl: 2662, tpExpProfit: 602.4, slExpLoss: 238.6, origin: '🤖',
  })
  const lines = cap.split('\n')
  assert.equal(lines.length, 11)
  assert.equal(lines[0], '🔴 SELL - XAUUSD 🤖')
  assert.equal(lines[1], '')
  assert.equal(lines[2], '📊 ENTRY: 2650.12 - 2662.05')
  assert.equal(lines[3], '')
  assert.equal(lines[4], '<b>🤬 SL ga tegib yopildi · 🩸 -238.60💲🩸</b>')
  assert.equal(lines[5], '')
  assert.match(lines[6], /^📌 Open: <tg-time unix="\d+" format="t">\d{2}:\d{2}<\/tg-time>$/)
  assert.match(lines[7], /^🕐 Close: <tg-time unix="\d+" format="t">\d{2}:\d{2}<\/tg-time>$/)
  assert.equal(lines[8], '🕛 35 daqiqa')
  assert.equal(lines[9], '')
  assert.equal(lines[10], '🔴 BITIM YOPILDI')
  assert.doesNotMatch(cap, /O‘zgarishlar/)
})

test('yopilish TP/SAVE/XAVFSIZ sabablari', () => {
  const tp = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.095, profit: 200,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'tp', isCopy: false,
    tp: 1.095, sl: 1.08, tpExpProfit: 200, slExpLoss: 100, origin: '🙋',
  })
  assert.equal(tp.split('\n')[4], '<b>🎉 TP ga tegib yopildi · 💲+200💲</b>')
  const save = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.0875, profit: 50,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'save', isCopy: false,
    tp: 1.095, sl: 1.08, tpExpProfit: 200, slExpLoss: 100, origin: '🤖',
  })
  assert.equal(save.split('\n')[4], '<b>🪓 SAVE bosildi · 💰 +50💲</b>')
  const xav = buildCloseCaption({
    symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, closePrice: 1.0862, profit: 24,
    openedAtMs: 1733700000000, closedAtMs: 1733704500000, cause: 'xavfsiz-sl', isCopy: false,
    tp: 1.095, sl: 1.0862, tpExpProfit: 200, slExpLoss: 100, origin: '🤖',
  })
  assert.equal(xav.split('\n')[4], '<b>🛡️ XAVFSIZ → SL ga tegib yopildi · 💰 +24💲</b>')
})

test('brokerOffsetMs: broker soati farqi hisobga olinadi, eski vaqt o‘zgarmaydi', () => {
  const now = Date.UTC(2026, 11, 25, 19, 16, 30)
  assert.equal(brokerOffsetMs(now + 2 * 3600000 - 3000, now), -2 * 3600000)
  assert.equal(brokerOffsetMs(now - 4000, now), 0)
  assert.equal(brokerOffsetMs(now - 17 * 60000, now), 0)
  assert.equal(brokerOffsetMs(0, now), 0)
})

test('vaqt: mintaqa ma’lum bo‘lsa oddiy matn, aks holda Telegram vaqti; joy nomi yozilmaydi', () => {
  const ms = Date.UTC(2026, 11, 26, 17, 2)
  assert.equal(clockText(ms), '<tg-time unix="1798304520" format="t">22:02</tg-time>')
  assert.equal(clockText(ms, 'Europe/London'), '17:02')
  const caption = buildOpenCaption({ symbol: 'BTCUSD', side: 'BUY', volume: 1, entry: 1, openedAtMs: ms, tz: 'Asia/Dubai' })
  assert.match(caption, /🕔 Open: 21:02/)
  assert.doesNotMatch(caption, /<tg-time|Toshkent/)
  const long = Array.from({ length: 80 }, (_, i) => `🛑 SL ${i} · ${clockText(ms)}`).join('\n')
  const clipped = clipCaption(long)
  assert.equal(clipped.split('<tg-time ').length, clipped.split('</tg-time>').length)
})
