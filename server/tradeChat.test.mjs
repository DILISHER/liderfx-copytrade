import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { CHAT_SCHEMA, addMessage, countMessages, deleteMessage, listMessages, resolveThread } from './tradeChat.mjs'

function setup() {
  const raw = new DatabaseSync(':memory:')
  raw.exec(`CREATE TABLE users (id INTEGER, first_name TEXT, username TEXT);
    CREATE TABLE mt5_accounts (id TEXT, user_id INTEGER, role TEXT, follow_trader_ids TEXT);
    CREATE TABLE trade_trackers (account_id TEXT, ticket INTEGER, is_copy INTEGER, source_ticket INTEGER);
    INSERT INTO users VALUES (1,'Temur',NULL),(2,'Ali',NULL),(3,'Vali',NULL);
    INSERT INTO mt5_accounts VALUES ('T',1,'trader',NULL),('F',2,'copier','["T"]'),('X',3,'copier','["other"]');
    INSERT INTO trade_trackers VALUES ('T',10,0,NULL),('F',99,1,10),('F',100,0,NULL),('X',98,1,10);`)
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
  assert.deepEqual(await countMessages(db, 3), {})

  assert.equal(await deleteMessage(db, 2, follower, seen[0].id), false, 'follower treyder xabarini o‘chirolmaydi')
  assert.equal(await deleteMessage(db, 1, trader, seen[1].id), true, 'treyder o‘z ipini tozalaydi')
})

test('bo‘sh, uzun va juda tez xabar qabul qilinmaydi', async () => {
  const db = setup()
  const t = await resolveThread(db, 1, 'T', 10)
  assert.equal((await addMessage(db, 1, t, '  ')).ok, false)
  assert.equal((await addMessage(db, 1, t, 'a'.repeat(501))).ok, false)
  for (let i = 0; i < 10; i++) assert.equal((await addMessage(db, 1, t, 'x', 5000 + i)).ok, true)
  assert.equal((await addMessage(db, 1, t, 'x', 5100)).code, 429)
})
