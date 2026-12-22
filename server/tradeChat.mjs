// Bitim chati: faqat bitim ochiq turganda. Treyder hammani ko'radi; follower faqat o'z va treyder
// xabarlarini ko'radi (followerlar bir-birini ko'rmaydi). Yopilgach chat yopiladi.
// Ip kaliti: (treyder hisobi, treyder ticketi). Follower o'z nusxa bitimi orqali shu ipga tushadi.
// db: { all(sql, params), run(sql, params) } — '?' belgili SQL.
import { randomUUID } from 'node:crypto'

export const CHAT_MAX = 500
const PER_MINUTE = 15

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

export const follows = (row, traderAccountId) => {
  let list = []
  try { list = JSON.parse(row.follow_trader_ids || '[]') } catch {}
  return !Array.isArray(list) || list.length === 0 || list.map(String).includes(String(traderAccountId))
}

async function isOpen(db, accountId, ticket) {
  const [row] = await db.all('SELECT positions FROM mt5_positions WHERE account_id = ?', [accountId])
  let list = []
  try { list = JSON.parse(row?.positions || '[]') } catch {}
  if (!Array.isArray(list) || !list.some((p) => Number(p.ticket) === Number(ticket))) return false
  const [trade] = await db.all('SELECT close_time FROM trade_trackers WHERE account_id = ? AND ticket = ?', [accountId, ticket])
  return !trade?.close_time
}

// Foydalanuvchining (hisob, ticket) bitimi qaysi ipga tegishli; ruxsat yo'q yoki bog'lanmagan bo'lsa null.
export async function resolveThread(db, userId, accountId, ticket) {
  if (!(await isOpen(db, accountId, ticket))) return null
  const [account] = await db.all('SELECT id, role, follow_trader_ids FROM mt5_accounts WHERE id = ? AND user_id = ?', [accountId, userId])
  if (!account) return null
  const [trade] = await db.all('SELECT is_copy, source_ticket FROM trade_trackers WHERE account_id = ? AND ticket = ?', [accountId, ticket])
  if (!trade) return null
  if (account.role === 'trader' && !Number(trade.is_copy)) return { traderAccountId: accountId, ticket: Number(ticket), owner: true, traderUserId: Number(userId) }
  const source = Number(trade.source_ticket)
  if (!source) return null
  const rows = await db.all(
    `SELECT t.account_id, a.user_id FROM trade_trackers t JOIN mt5_accounts a ON a.id = t.account_id
     WHERE t.ticket = ? AND a.role = 'trader'`, [source])
  const match = rows.find((r) => follows(account, r.account_id))
  if (!match || !(await isOpen(db, match.account_id, source))) return null
  return { traderAccountId: match.account_id, ticket: source, owner: Number(match.user_id) === Number(userId), traderUserId: Number(match.user_id) }
}

export async function listMessages(db, userId, thread) {
  const limit = thread.owner ? '' : 'AND c.user_id IN (?, ?)'
  const rows = await db.all(
    `SELECT c.id, c.user_id, c.text, c.created_at, u.first_name, u.username
     FROM trade_comments c
     LEFT JOIN users u ON u.id = c.user_id
     WHERE c.trader_account_id = ? AND c.ticket = ? ${limit} ORDER BY c.created_at DESC LIMIT 200`,
    [thread.traderAccountId, thread.ticket, ...(thread.owner ? [] : [userId, thread.traderUserId])])
  rows.reverse()
  return rows.map((r) => {
    const mine = Number(r.user_id) === Number(userId)
    return {
      id: r.id,
      name: r.first_name || r.username || 'Foydalanuvchi',
      role: Number(r.user_id) === thread.traderUserId ? 'trader' : 'follower',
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

// Foydalanuvchiga ko'rinadigan xabarlar soni (faqat ochiq bitimlar): { "hisob:ticket": n }.
export async function countMessages(db, userId) {
  const accounts = await db.all('SELECT id FROM mt5_accounts WHERE user_id = ?', [userId])
  const out = {}
  for (const account of accounts) {
    const [row] = await db.all('SELECT positions FROM mt5_positions WHERE account_id = ?', [account.id])
    let list = []
    try { list = JSON.parse(row?.positions || '[]') } catch {}
    for (const p of Array.isArray(list) ? list : []) {
      const thread = await resolveThread(db, userId, account.id, Number(p.ticket))
      if (!thread) continue
      const n = (await listMessages(db, userId, thread)).length
      if (n) out[`${account.id}:${p.ticket}`] = n
    }
  }
  return out
}
