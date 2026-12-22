// Bitim chati: treyder bitimi bo'yicha treyder va uning followerlari yozishadi.
// Ip kaliti: (treyder hisobi, treyder ticketi). Follower o'z nusxa bitimi orqali shu ipga tushadi.
// db: { all(sql, params), run(sql, params) } — '?' belgili SQL.
import { randomUUID } from 'node:crypto'

export const CHAT_MAX = 500
const PER_MINUTE = 10

export const CHAT_SCHEMA = `
  CREATE TABLE IF NOT EXISTS trade_comments (
    id TEXT PRIMARY KEY,
    trader_account_id TEXT NOT NULL,
    ticket BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    text TEXT NOT NULL,
    created_at BIGINT NOT NULL
  )
`

const follows = (row, traderAccountId) => {
  let list = []
  try { list = JSON.parse(row.follow_trader_ids || '[]') } catch {}
  return !Array.isArray(list) || list.length === 0 || list.map(String).includes(String(traderAccountId))
}

// Foydalanuvchining (hisob, ticket) bitimi qaysi ipga tegishli; ruxsat yo'q yoki bog'lanmagan bo'lsa null.
export async function resolveThread(db, userId, accountId, ticket) {
  const [account] = await db.all('SELECT id, role, follow_trader_ids FROM mt5_accounts WHERE id = ? AND user_id = ?', [accountId, userId])
  if (!account) return null
  const [trade] = await db.all('SELECT is_copy, source_ticket FROM trade_trackers WHERE account_id = ? AND ticket = ?', [accountId, ticket])
  if (!trade) return null
  if (account.role === 'trader' && !Number(trade.is_copy)) return { traderAccountId: accountId, ticket: Number(ticket), owner: true }
  const source = Number(trade.source_ticket)
  if (!source) return null
  const rows = await db.all(
    `SELECT t.account_id, a.user_id FROM trade_trackers t JOIN mt5_accounts a ON a.id = t.account_id
     WHERE t.ticket = ? AND a.role = 'trader'`, [source])
  const match = rows.find((r) => follows(account, r.account_id))
  return match ? { traderAccountId: match.account_id, ticket: source, owner: Number(match.user_id) === Number(userId) } : null
}

export async function listMessages(db, userId, thread) {
  const rows = await db.all(
    `SELECT c.id, c.user_id, c.text, c.created_at, u.first_name, u.username, a.user_id AS trader_user_id
     FROM trade_comments c
     LEFT JOIN users u ON u.id = c.user_id
     LEFT JOIN mt5_accounts a ON a.id = c.trader_account_id
     WHERE c.trader_account_id = ? AND c.ticket = ? ORDER BY c.created_at ASC LIMIT 200`,
    [thread.traderAccountId, thread.ticket])
  return rows.map((r) => {
    const mine = Number(r.user_id) === Number(userId)
    return {
      id: r.id,
      name: r.first_name || r.username || 'Foydalanuvchi',
      role: Number(r.user_id) === Number(r.trader_user_id) ? 'trader' : 'follower',
      mine,
      canDelete: mine || thread.owner,
      text: r.text,
      createdAt: Number(r.created_at),
    }
  })
}

export async function addMessage(db, userId, thread, input, now = Date.now()) {
  const text = typeof input === 'string' ? input.trim() : ''
  if (!text || text.length > CHAT_MAX) return { ok: false, code: 400, error: `Xabar 1–${CHAT_MAX} belgi bo‘lsin` }
  const [{ n }] = await db.all('SELECT COUNT(*) AS n FROM trade_comments WHERE user_id = ? AND created_at > ?', [userId, now - 60_000])
  if (Number(n) >= PER_MINUTE) return { ok: false, code: 429, error: 'Juda tez yozyapsiz, biroz kuting' }
  await db.run('INSERT INTO trade_comments (id, trader_account_id, ticket, user_id, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [randomUUID(), thread.traderAccountId, thread.ticket, userId, text, now])
  return { ok: true }
}

export async function deleteMessage(db, userId, thread, id) {
  const [row] = await db.all('SELECT user_id FROM trade_comments WHERE id = ? AND trader_account_id = ? AND ticket = ?', [id, thread.traderAccountId, thread.ticket])
  if (!row || (!thread.owner && Number(row.user_id) !== Number(userId))) return false
  await db.run('DELETE FROM trade_comments WHERE id = ?', [id])
  return true
}

// Foydalanuvchi bitimlaridagi xabarlar soni: { "hisob:ticket": n }.
export async function countMessages(db, userId) {
  const rows = await db.all(
    `SELECT t.account_id, t.ticket, a.follow_trader_ids, a.role, c.trader_account_id, COUNT(c.id) AS n
     FROM trade_trackers t
     JOIN mt5_accounts a ON a.id = t.account_id
     JOIN trade_comments c ON c.ticket = CASE WHEN a.role = 'trader' AND COALESCE(t.is_copy, 0) = 0 THEN t.ticket ELSE t.source_ticket END
     WHERE a.user_id = ?
     GROUP BY t.account_id, t.ticket, a.follow_trader_ids, a.role, c.trader_account_id`, [userId])
  const out = {}
  for (const r of rows) {
    const mineAsTrader = r.role === 'trader' && r.trader_account_id === r.account_id
    if (mineAsTrader || (r.role !== 'trader' && follows(r, r.trader_account_id))) out[`${r.account_id}:${r.ticket}`] = Number(r.n)
  }
  return out
}
