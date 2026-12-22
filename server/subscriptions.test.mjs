import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { SUB_SCHEMAS, createSubscriptions } from './subscriptions.mjs'

test('pullik treyder to‘lovgacha yopiq, muddat tugasa yana yopiladi', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE mt5_accounts (id TEXT PRIMARY KEY, user_id BIGINT)')
  db.prepare('INSERT INTO mt5_accounts VALUES (?, ?)').run('t1', 1)
  for (const s of SUB_SCHEMAS) db.exec(s)
  let time = 1000
  const subs = createSubscriptions(async (sql, p) => db.prepare(sql).all(...p), () => time)
  assert.equal(await subs.hasAccess(2, 't1', 1), true) // narx yo'q
  assert.equal(await subs.setPrice('t1', -5), false)
  await subs.setPrice('t1', 500)
  assert.equal(await subs.hasAccess(2, 't1', 1), false)
  assert.equal(await subs.hasAccess(1, 't1', 1), true)
  assert.deepEqual(await subs.lockedFor(2), ['t1'])
  const pay = { paymentId: 'c1', userId: 2, accountId: 't1', amount: 500, expiresAt: 5000 }
  assert.equal(await subs.record(pay), true)
  assert.equal(await subs.record(pay), false)
  assert.equal(await subs.hasAccess(2, 't1', 1), true)
  assert.deepEqual(await subs.lockedFor(2), [])
  time = 6000
  assert.equal(await subs.hasAccess(2, 't1', 1), false)
})
