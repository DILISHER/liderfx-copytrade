import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { tradeOpenedAt } from './bot.mjs'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('ochilgan vaqt: o‘zimiz ko‘rgani, bo‘lmasa broker tarixidagi farq, bo‘lmasa noma’lum', () => {
  const closedAt = 1_000_000_000
  assert.equal(tradeOpenedAt({ openedAt: closedAt - 5000 }, closedAt - 9000, closedAt), closedAt - 5000)
  assert.equal(tradeOpenedAt({ openedAt: 0 }, closedAt - 9000, closedAt), closedAt - 9000)
  // Broker soati 2 soat oldinda: saqlangan vaqt yaroqsiz, tarixdagi farq olinadi.
  assert.equal(tradeOpenedAt({ openTime: 7200, closeTime: 7290, fromHistory: true }, closedAt + 7_200_000, closedAt), closedAt - 90_000)
  // Tarix topilmagan: ikki vaqt har xil soatda — hisoblanmaydi.
  assert.equal(tradeOpenedAt({ openTime: 7200, closeTime: 90, fromHistory: false }, 0, closedAt), 0)
})

test('yopilgan bitim: tugmalar olinadi, davomiylik to‘g‘ri, eski tugmalar tozalanadi', { timeout: 60000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'close-flow-'))
  const log = path.join(dir, 'tg.ndjson')
  const dbPath = path.join(dir, 'db.sqlite')
  fs.writeFileSync(log, '')
  const port = 18000 + Math.floor(Math.random() * 2000)
  const server = spawn(process.execPath, ['--import', './server/testing/fakeTelegram.mjs', 'server/index.mjs'], {
    env: { PATH: process.env.PATH, PORT: String(port), BOT_TOKEN: '1:test', SESSION_SECRET: 'x'.repeat(48), MT5_AGENT_TOKEN: 'a'.repeat(48), DATABASE_PATH: dbPath, FAKE_TG_LOG: log },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  server.stdout.on('data', (chunk) => { output += chunk })
  server.stderr.on('data', (chunk) => { output += chunk })
  try {
    for (let i = 0; i < 100 && !output.includes('backend http'); i += 1) await sleep(100)
    const db = new DatabaseSync(dbPath)
    const stamp = new Date().toISOString()
    db.prepare(`INSERT INTO mt5_accounts (id, user_id, role, login, server, account_type, secret, status, created_at, updated_at) VALUES ('acc1', 42, 'trader', '111', 'S', 'demo', 'x', 'deployed', ?, ?)`).run(stamp, stamp)
    // Oldin qolib ketgan tugmalar.
    db.prepare(`INSERT INTO trade_trackers (account_id, ticket, user_id, open_message_id, closed_notified_at) VALUES ('acc1', 9, 42, 999, ?)`).run(Date.now())

    const post = async (body) => {
      const res = await fetch(`http://127.0.0.1:${port}/api/agent/accounts/acc1/positions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agent-Token': 'a'.repeat(48) }, body: JSON.stringify(body),
      })
      assert.equal(res.status, 200, await res.text())
    }
    const calls = () => fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
    const buttons = (id) => {
      let on = false
      for (const call of calls()) {
        if (call.sent !== id) continue
        const markup = call.body.reply_markup
        const parsed = typeof markup === 'string' ? JSON.parse(markup) : markup
        on = Boolean(parsed?.inline_keyboard?.length)
      }
      return on
    }
    const openIds = () => calls().filter((c) => c.method.startsWith('send') && String(c.body.reply_markup ?? '').includes('lf:close') || c.body.reply_markup?.inline_keyboard?.length && c.method.startsWith('send')).map((c) => c.sent)
    const closeTexts = () => calls().map((c) => String(c.body.caption ?? c.body.text ?? '')).filter((t) => t.includes('BITIM YOPILDI'))
    // Broker soati 2 soat oldinda.
    const position = (ticket, extra = {}) => ({ ticket, symbol: 'BTCUSD', type: 0, volume: 0.01, price_open: 100, price_current: 101, sl: 99, tp: 103, profit: 1, time: Math.floor(Date.now() / 1000) + 7200, ...extra })

    await post({ positions: [] })
    // 1) Agent yopilish ma'lumotini yuboradi; shu orada SL ham o'zgargan.
    const seenAt = Date.now() - 65_000
    await post({ positions: [position(1, { seenAt })] })
    await sleep(800)
    const first = openIds().at(-1)
    assert.ok(buttons(first), 'ochilish xabarida tugma bor')
    await post({ positions: [position(1, { seenAt, sl: 99.5 })] })
    await post({ positions: [], closed: [{ ...position(1), openPrice: 100, closePrice: 99.5, openTime: position(1).time, closeTime: Math.floor(Date.now() / 1000), openedAt: seenAt, closedAt: Date.now(), fromHistory: false, reason: '' }] })
    await sleep(1500)
    assert.equal(buttons(first), false, 'yopilgach tugma qolmaydi')
    assert.equal(closeTexts().length, 1)
    assert.match(closeTexts()[0], /1 daqiqa [5-8] soniya/)

    // 2) Eski agent: yopilish ma'lumoti yo'q — server o'zi xabar beradi.
    await post({ positions: [position(2)] })
    await sleep(2200)
    const second = openIds().at(-1)
    assert.ok(second !== first && buttons(second))
    await post({ positions: [] })
    await sleep(7500)
    assert.equal(buttons(second), false)
    assert.equal(closeTexts().length, 2)
    assert.doesNotMatch(closeTexts()[1], /🕛 0 soniya/)
    assert.match(closeTexts()[1], /🕛 \d+ soniya/)

    // 3) Server ochilganda eski qolgan tugma tozalanadi.
    await sleep(1500)
    assert.ok(calls().some((c) => c.method === 'editMessageReplyMarkup' && c.sent === 999))
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trade_trackers WHERE open_message_id IS NOT NULL AND closed_notified_at IS NOT NULL').get().n, 0)
    // Vaqt yozilgan har bir xabar HTML rejimida ketadi (o'quvchi o'z vaqtini ko'radi).
    const timed = calls().filter((c) => JSON.stringify(c.body).includes('tg-time'))
    assert.ok(timed.length >= 4)
    for (const c of timed) assert.match(JSON.stringify(c.body), /parse_mode\\?"?:\\?"?HTML/, c.method)
    // Bazadagi vaqt broker soatida emas.
    const row = db.prepare('SELECT close_time FROM trade_trackers WHERE ticket = 1').get()
    assert.ok(Math.abs(row.close_time - Date.now() / 1000) < 60)
    db.close()
  } catch (error) {
    console.log(output)
    throw error
  } finally {
    server.kill()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
