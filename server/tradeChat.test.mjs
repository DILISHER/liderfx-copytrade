import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { CHAT_SCHEMA, addMessage, countMessages, deleteMessage, listMessages, resolveThread } from './tradeChat.mjs'
import { listWins } from './winsFeed.mjs'

function setup() {
  const raw = new DatabaseSync(':memory:')
  raw.exec(`CREATE TABLE users (id INTEGER, first_name TEXT, username TEXT);
    CREATE TABLE mt5_accounts (id TEXT, user_id INTEGER, role TEXT, follow_trader_ids TEXT, account_type TEXT DEFAULT 'demo', currency TEXT);
    CREATE TABLE trade_trackers (account_id TEXT, ticket INTEGER, is_copy INTEGER, source_ticket INTEGER, close_time INTEGER,
      symbol TEXT, type INTEGER, entry REAL, tp REAL, close_price REAL, close_reason TEXT, last_profit REAL, open_balance REAL);
    CREATE TABLE mt5_positions (account_id TEXT, positions TEXT);
    INSERT INTO users VALUES (1,'Temur',NULL),(2,'Ali',NULL),(3,'Vali',NULL);
    INSERT INTO mt5_accounts (id, user_id, role, follow_trader_ids) VALUES ('T',1,'trader',NULL),('F',2,'copier','["T"]'),('G',3,'copier','["T"]'),('X',3,'copier','["other"]');
    INSERT INTO trade_trackers (account_id, ticket, is_copy, source_ticket) VALUES ('T',10,0,NULL),('F',99,1,10),('F',100,0,NULL),('X',98,1,10),('G',97,1,10);
    INSERT INTO mt5_positions VALUES ('T','[{"ticket":10}]'),('F','[{"ticket":99},{"ticket":100}]'),('X','[{"ticket":98}]'),('G','[{"ticket":97}]');`)
  raw.exec(CHAT_SCHEMA)
  return { all: async (sql, p = []) => raw.prepare(sql).all(...p), run: async (sql, p = []) => { raw.prepare(sql).run(...p) } }
}

test('treyder va follower bitta ipda, begona kirmaydi', async () => {
  const db = setup()
  const trader = await resolveThread(db, 1, 'T', 10)
  const follower = await resolveThread(db, 2, 'F', 99)
  assert.equal(follower.traderAccountId, 'T')
  assert.equal(follower.ticket, 10)
  assert.equal(follower.owner, false)
  assert.equal(await resolveThread(db, 3, 'X', 98), null, 'treyderni kuzatmaydi')
  assert.equal(await resolveThread(db, 3, 'F', 99), null, 'birovning hisobi')
  assert.equal(await resolveThread(db, 2, 'F', 100), null, 'nusxa emas')

  await addMessage(db, 1, trader, 'Nega kirdim', 1000)
  await addMessage(db, 2, follower, 'Rahmat', 2000)
  const seen = await listMessages(db, 2, follower)
  assert.deepEqual(seen.map((m) => [m.name, m.role, m.mine, m.canDelete]), [['Temur', 'trader', false, false], ['Ali', 'follower', true, true]])
  assert.deepEqual(await countMessages(db, 1), { 'T:10': 2 })
  assert.deepEqual(await countMessages(db, 2), { 'F:99': 2 })
  assert.deepEqual(await countMessages(db, 3), { 'G:97': 1 }, 'faqat treyder xabari sanaladi')

  const other = await resolveThread(db, 3, 'G', 97)
  await addMessage(db, 3, other, 'Boshqa follower', 3000)
  assert.deepEqual((await listMessages(db, 3, other)).map((m) => m.text), ['Nega kirdim', 'Boshqa follower'])
  assert.deepEqual((await listMessages(db, 2, follower)).map((m) => m.text), ['Nega kirdim', 'Rahmat'])
  assert.equal((await listMessages(db, 1, trader)).length, 3)

  assert.equal(await deleteMessage(db, 2, follower, seen[0].id), false, 'follower treyder xabarini o‘chirolmaydi')
  assert.equal(await deleteMessage(db, 1, trader, seen[1].id), true, 'treyder o‘z ipini tozalaydi')
})

test('bo‘sh, uzun va juda tez xabar qabul qilinmaydi', async () => {
  const db = setup()
  const t = await resolveThread(db, 1, 'T', 10)
  assert.equal((await addMessage(db, 1, t, '  ')).ok, false)
  assert.equal((await addMessage(db, 1, t, 'a'.repeat(501))).ok, false)
  for (let i = 0; i < 15; i++) assert.equal((await addMessage(db, 1, t, 'x', 5000 + i)).ok, true)
  assert.equal((await addMessage(db, 1, t, 'x', 5100)).code, 429)
})

test('bitim yopilgach chat yopiladi, foydalisi lentaga chiqadi', async () => {
  const db = setup()
  await db.run("UPDATE trade_trackers SET close_time = 100, symbol = 'EURUSD', type = 0, entry = 1.1, tp = 1.11, close_price = 1.11, last_profit = 50 WHERE account_id = 'T'")
  await db.run("UPDATE mt5_positions SET positions = '[]' WHERE account_id = 'T'")
  assert.equal(await resolveThread(db, 1, 'T', 10), null)
  assert.equal(await resolveThread(db, 2, 'F', 99), null, 'follower nusxasi ochiq bo‘lsa ham')
  const [win, ...rest] = await listWins(db)
  assert.equal(rest.length, 0, 'follower nusxalari lentaga kirmaydi')
  assert.equal(win.tpHit, true)
  assert.equal(win.trader, 'Temur')
  assert.equal('profit' in win, false)
  await db.run("UPDATE trade_trackers SET close_time = 101, last_profit = 75, open_balance = 1000 WHERE account_id = 'F' AND ticket = 99")
  const [again] = await listWins(db)
  assert.deepEqual(again.copiers, [{ name: 'Ali', open: false, percent: 7.5 }, { name: 'Vali', open: true, percent: null }], 'treyderni kuzatmaydigan hisob ro‘yxatda yo‘q')
  await db.run('UPDATE trade_trackers SET last_profit = -5')
  assert.equal((await listWins(db)).length, 0)
})
