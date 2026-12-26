import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { sign } from '@telegram-apps/init-data-node'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('nusxa: qo‘lda SL/TP, kechikib ochilish, ochilmaslik va broker farqi izohlari', { timeout: 90000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-rules-'))
  const log = path.join(dir, 'tg.ndjson')
  const dbPath = path.join(dir, 'db.sqlite')
  fs.writeFileSync(log, '')
  const port = 20000 + Math.floor(Math.random() * 2000)
  const server = spawn(process.execPath, ['--import', './server/testing/fakeTelegram.mjs', 'server/index.mjs'], {
    env: { PATH: process.env.PATH, PORT: String(port), BOT_TOKEN: '1:test', SESSION_SECRET: 'x'.repeat(48), MT5_AGENT_TOKEN: 'a'.repeat(48), DATABASE_PATH: dbPath, FAKE_TG_LOG: log, COPY_NOTE_WAIT_MS: '1500' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  server.stdout.on('data', (chunk) => { output += chunk })
  server.stderr.on('data', (chunk) => { output += chunk })
  try {
    for (let i = 0; i < 100 && !output.includes('backend http'); i += 1) await sleep(100)
    const db = new DatabaseSync(dbPath)
    const stamp = new Date().toISOString()
    const add = db.prepare(`INSERT INTO mt5_accounts (id, user_id, role, login, server, account_type, secret, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'S', 'demo', 'x', 'deployed', ?, ?)`)
    add.run('tr', 42, 'trader', '111', stamp, stamp)
    add.run('cp', 43, 'copier', '222', stamp, stamp)

    const call = async (account, route, body) => {
      const res = await fetch(`http://127.0.0.1:${port}/api/agent/accounts/${account}/${route}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agent-Token': 'a'.repeat(48) }, body: JSON.stringify(body),
      })
      assert.equal(res.status, 200, await res.text())
    }
    const texts = () => fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
      .filter((c) => String(c.body.chat_id) === '43').map((c) => String(c.body.caption ?? c.body.text ?? c.body.media ?? ''))
    const pos = (ticket, extra = {}) => ({ ticket, symbol: 'XAUUSD', type: 0, volume: 0.1, price_open: 3000, price_current: 3000, sl: 2990, tp: 3020, profit: 0, ...extra })
    const copy = (ticket, source, extra = {}) => pos(ticket, { magic: 770077, comment: `LF:${source}`, ...extra })
    const closedBySl = (p) => ({ ...p, openPrice: 3000, closePrice: 2990, profit: -10, closedAt: Date.now(), openedAt: Date.now() - 5000, reason: '4' })

    await call('tr', 'positions', { positions: [] })
    await call('cp', 'positions', { positions: [] })
    await call('tr', 'positions', { positions: [pos(1), pos(2), pos(3)] })
    await call('cp', 'positions', { positions: [copy(501, 1), copy(502, 2, { late: 12 }), copy(503, 3)] })
    await sleep(2500)
    assert.ok(texts().some((t) => t.includes('12 soniyada qaytdi')), 'kechikish izohi')

    // Foydalanuvchi SL ni o'zi o'zgartirdi: bitta ogohlantirish (takrorlanmaydi).
    const own = copy(501, 1, { sl: 2995, manualSl: true })
    await call('cp', 'positions', { positions: [own, copy(502, 2, { late: 12 }), copy(503, 3)] })
    await call('cp', 'positions', { positions: [own, copy(502, 2, { late: 12 }), copy(503, 3)] })
    await sleep(2500)
    const warnings = texts().filter((t) => t.startsWith('✋ Siz SL ni'))
    assert.equal(warnings.length, 1, warnings.join('\n---\n'))
    assert.match(warnings[0], /statistikangizga ta'sir qiladi/)

    // Treyderning 1 va 2 bitimlari ochiq, 3-bitim yopilgan.
    await call('tr', 'positions', { positions: [pos(1), pos(2)], closed: [closedBySl(pos(3))] })
    await sleep(800)
    await call('cp', 'positions', { positions: [], closed: [closedBySl(own), closedBySl(copy(502, 2)), closedBySl(copy(503, 3))] })
    await sleep(6000)
    const closes = texts().filter((t) => t.includes('BITIM YOPILDI'))
    assert.equal(closes.length, 3, closes.join('\n---\n'))
    assert.equal(closes.filter((t) => t.includes("Siz o'zgartirgan SL/TP")).length, 1)
    assert.equal(closes.filter((t) => t.includes('Treyder bitimi hali ochiq')).length, 1)

    await call('cp', 'copy-events', { kind: 'skipped', reason: 'timeout', symbol: 'XAUUSD', side: 'buy', traderPrice: 3000, price: 3002.6, sourceTicket: 9 })
    await sleep(1500)
    assert.ok(texts().some((t) => t.includes('Bitim sizda ochilmadi') && t.includes('3002.6') && t.includes('1 daqiqa')), 'ochilmadi xabari')

    // Birinchi qo'yilgan SL/TP "o'zgartirildi" deb chiqmaydi; keyingi o'zgarish chiqadi. SELL ham xavfsiz deb sanalmaydi.
    const mine = () => texts().filter((t) => t.includes('7777.00') || t.includes('6666.00'))
    const sell = (sl, tp) => pos(20, { type: 1, price_open: 7000, price_current: 7000, sl, tp })
    await call('cp', 'positions', { positions: [sell(0, 0)] })
    await sleep(1500)
    await call('cp', 'positions', { positions: [sell(7777, 6666)] })
    await sleep(2500)
    assert.ok(mine().length >= 1, 'SL/TP xabarda ko‘rinadi')
    assert.ok(!mine().some((t) => t.includes("O'zgartirildi") || t.includes('XAVFSIZ❗')), mine().join('\n---\n'))
    await call('cp', 'positions', { positions: [sell(7778, 6666)] })
    await sleep(2500)
    assert.ok(texts().some((t) => t.includes("O'zgartirildi") && t.includes('SL 7778.00')))

    await call('cp', 'copy-events', { kind: 'detached', symbol: 'XAUUSD', side: 'buy', ticket: 20, sourceTicket: 10 })
    await sleep(1500)
    assert.ok(texts().some((t) => t.includes('sizniki OCHIQ qoldi')), 'ochiq qoldi xabari')
    db.close()

    // M1 va M15 shamlar xotirada, M5 bazada saqlanadi; ilova tanlagan taymfreymni oladi.
    // Har kimga o'z vaqti: ilova ochilganda mintaqa saqlanadi.
    const bars = (step) => [0, 1, 2].map((n) => [1800000000 + n * step, 3000, 3001, 2999, 3000])
    await call('cp', 'positions', { positions: [pos(30)], candles: { XAUUSD: bars(300), 'XAUUSD|M1': bars(60), 'XAUUSD|M15': bars(900) } })
    await call('cp', 'positions', { positions: [pos(30)] })
    const initData = sign({ user: { id: 43, first_name: 'A' } }, '1:test', new Date())
    const auth = await (await fetch(`http://127.0.0.1:${port}/api/auth/telegram`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData, deviceId: 'device-test-1', tz: 'Asia/Kolkata' }) })).json()
    for (const [query, step] of [['', 300], ['?tf=M1', 60], ['?tf=M5', 300], ['?tf=M15', 900]]) {
      const res = await (await fetch(`http://127.0.0.1:${port}/api/mt5/accounts/cp/positions/30/chart${query}`, { headers: { Authorization: `Bearer ${auth.session}` } })).json()
      assert.equal(res.candles?.[1]?.[0] - res.candles?.[0]?.[0], step, `${query} ${JSON.stringify(res).slice(0, 200)}`)
    }
    assert.equal(new DatabaseSync(dbPath).prepare('SELECT tz FROM users WHERE id = 43').get()?.tz, 'Asia/Kolkata')
  } finally {
    server.kill()
  }
})
