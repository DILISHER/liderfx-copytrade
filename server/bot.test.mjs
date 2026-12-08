import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import {
  buildChartUrl, buildChartWidgetHtml, buildWidgetState, commandTypeForAction, isCopyPosition, parseCommandCallback, tradeCaption, tradeKeyboard,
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


test('vijet HTML: o‘lcham chegaralari va TelegramWidget API', () => {
  const html = buildChartWidgetHtml()
  assert.ok(Buffer.byteLength(html, 'utf8') <= 32768)
  const compressed = deflateSync(html, { level: 9 }).length
  assert.ok(compressed <= 4096, `zlib=${compressed}`)
  assert.match(html, /TelegramWidget/)
  assert.match(html, /chatDataChanged/)
  assert.match(html, /<canvas/)
  assert.match(html, /SAVE/)
  assert.match(html, /XAVFSIZ/)
})

test('vijet holati: 1024 baytdan oshmaydi, narxlar bazadan tiklanadi', () => {
  const candles = Array.from({ length: 60 }, (_, i) => [1733700000 + i * 60, 1.085 + i * 0.0001, 1.086 + i * 0.0001, 1.084 + i * 0.0001, 1.0855 + i * 0.0001])
  const json = buildWidgetState({ symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, current: 1.091, sl: 1.08, tp: 1.095, profit: 120.5, ticket: 501, role: 'trader' }, candles)
  assert.ok(Buffer.byteLength(json, 'utf8') <= 1024, `bytes=${Buffer.byteLength(json, 'utf8')}`)
  const st = JSON.parse(json)
  assert.equal(st.tk, 501)
  assert.equal(st.r, 1)
  assert.equal(st.side, 1)
  assert.ok(Math.abs(st.bs + st.e / st.sc - 1.085) < 1e-9)
  assert.ok(Math.abs(st.bs + st.sl / st.sc - 1.08) < 1e-9)
  assert.ok(st.k.length >= 8 && st.k.length <= 36)
})
