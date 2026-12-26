import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { copierResults } from './copierResults.mjs'

test('nusxalovchilar natijasi: faqat shu treyderdan, real hisob, oxirgi 30 kun', async () => {
  const sql = new DatabaseSync(':memory:')
  sql.exec(`CREATE TABLE mt5_accounts (id TEXT, role TEXT, trade_mode TEXT);
    CREATE TABLE trade_trackers (account_id TEXT, ticket INTEGER, source_ticket INTEGER, close_time INTEGER, last_profit REAL);
    INSERT INTO mt5_accounts VALUES ('tr','trader','live'), ('a','copier','live'), ('b','copier',NULL), ('d','copier','demo'), ('o','copier','live'), ('old','copier','live');`)
  const now = Date.UTC(2026, 11, 26)
  const sec = now / 1000
  const add = sql.prepare('INSERT INTO trade_trackers VALUES (?,?,?,?,?)')
  add.run('tr', 1, null, sec - 100, 5); add.run('tr', 2, null, sec - 100, 5)
  add.run('a', 10, 1, sec - 90, 20); add.run('a', 11, 2, sec - 80, -5)
  add.run('b', 12, 1, sec - 90, -1)
  add.run('d', 13, 1, sec - 90, 50)
  add.run('o', 14, 999, sec - 90, 50)
  add.run('old', 15, 1, sec - 40 * 86400, 50)
  const db = { all: async (q, p) => sql.prepare(q).all(...p) }
  assert.deepEqual(await copierResults(db, 'tr', now), { total: 2, profitable: 1, days: 30 })
})
