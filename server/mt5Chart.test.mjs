import test from 'node:test'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { renderMt5Chart } from './mt5-chart.mjs'

function sampleCandles() {
  const rows = []
  let price = 1.085
  const nowSec = Math.floor(Date.now() / 1000)
  for (let i = 0; i < 42; i++) {
    const open = price
    const close = open + Math.sin(i / 4) * 0.0009 + 0.0002
    rows.push([nowSec - (41 - i) * 60, open, Math.max(open, close) + 0.0003, Math.min(open, close) - 0.0003, close])
    price = close
  }
  return rows
}

const TRADE = { symbol: 'EURUSD', side: 'BUY', volume: 0.2, entry: 1.085, current: 1.099, sl: 1.08, tp: 1.095 }

test('MT5 grafik: PNG imzosi, telefon o‘lchami, qora fon va sham ranglari', () => {
  const buf = renderMt5Chart(TRADE, sampleCandles())
  assert.equal(buf[0], 0x89)
  assert.equal(buf.toString('ascii', 1, 4), 'PNG')
  const png = PNG.sync.read(buf)
  assert.equal(png.width, 1080)
  assert.equal(png.height, 2166)
  const count = (rgb) => {
    let n = 0
    for (let i = 0; i < png.data.length; i += 4) if (png.data[i] === rgb[0] && png.data[i + 1] === rgb[1] && png.data[i + 2] === rgb[2]) n++
    return n
  }
  assert.ok(count([0x26, 0xa6, 0x9a]) > 500)
  assert.ok(count([0xef, 0x53, 0x50]) > 100)
  assert.ok(count([0, 0, 0]) > 1500000)
})

test('shamsiz ham darajalar chiziladi; maʼlumot bo‘lmasa xato', () => {
  const buf = renderMt5Chart(TRADE, [])
  assert.equal(buf.toString('ascii', 1, 4), 'PNG')
  assert.throws(() => renderMt5Chart({ symbol: 'X', side: 'BUY', volume: 1, entry: 0 }, []))
})

test('SELL va indeks narxlari ham chiziladi', () => {
  const rows = sampleCandles().map(([ts, o, h, l, c]) => [ts, o * 42000, h * 42000, l * 42000, c * 42000])
  const buf = renderMt5Chart({ symbol: 'US30', side: 'SELL', volume: 0.1, entry: 45570, current: 46100, sl: 46200, tp: 45200 }, rows)
  assert.equal(buf.toString('ascii', 1, 4), 'PNG')
  assert.ok(buf.length > 5000)
})

test('treyder ko‘rinishi: fon va sham ranglari skrinshotda qo‘llanadi; yaroqsiz rang standartga qaytadi', () => {
  const theme = { bg: '#ffffff', up: '#1e88ff', upBody: '#1e88ff', down: '#f0453a', downBody: '#f0453a' }
  const png = PNG.sync.read(renderMt5Chart({ ...TRADE, theme }, sampleCandles()))
  let white = 0
  let blue = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b] = [png.data[i], png.data[i + 1], png.data[i + 2]]
    if (r === 255 && g === 255 && b === 255) white++
    if (r === 30 && g === 136 && b === 255) blue++
  }
  assert.ok(white > 1500000, `white=${white}`)
  assert.ok(blue > 500, `blue=${blue}`)
  const realNow = Date.now
  Date.now = () => 1766500000000
  try { assert.deepEqual(renderMt5Chart({ ...TRADE, theme: { bg: 'red' } }, []), renderMt5Chart(TRADE, [])) } finally { Date.now = realNow }
})
