import { follows } from './tradeChat.mjs'

// Foydali yopilgan treyder bitimlari lentasi: hamma foydalanuvchiga ochiq.
// Pul miqdori va lot umuman qaytarilmaydi. Nusxalaganlar ro'yxatida faqat ism va foiz
// (foiz = bitim natijasi / bitim ochilgandagi balans)
// (hisob raqami, id yo'q — profilga o'tib bo'lmaydi).
async function listCopiers(db, traderAccountId, ticket) {
  const rows = await db.all(
    `SELECT t.last_profit, t.close_time, t.open_balance, a.follow_trader_ids, u.first_name, u.username
     FROM trade_trackers t
     JOIN mt5_accounts a ON a.id = t.account_id
     LEFT JOIN users u ON u.id = a.user_id
     WHERE t.source_ticket = ? AND a.role = 'copier'`, [ticket])
  return rows.filter((r) => follows(r, traderAccountId)).map((r) => ({
    name: r.first_name || r.username || 'Foydalanuvchi',
    open: !r.close_time,
    percent: r.close_time && Number(r.open_balance) > 0 ? ((Number(r.last_profit) || 0) / Number(r.open_balance)) * 100 : null,
  })).sort((a, b) => (b.percent ?? -Infinity) - (a.percent ?? -Infinity))
}
export async function listWins(db, limit = 100) {
  const rows = await db.all(
    `SELECT t.account_id, t.ticket, t.symbol, t.type, t.entry, t.tp, t.close_price, t.close_time, t.close_reason,
            a.account_type, u.first_name, u.username
     FROM trade_trackers t
     JOIN mt5_accounts a ON a.id = t.account_id
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.role = 'trader' AND COALESCE(t.is_copy, 0) = 0 AND t.close_time IS NOT NULL AND t.last_profit > 0
     ORDER BY t.close_time DESC LIMIT ?`, [limit])
  return Promise.all(rows.map(async (r) => {
    const buy = Number(r.type) === 0
    const entry = Number(r.entry) || 0
    const exit = Number(r.close_price) || 0
    const tp = Number(r.tp) || 0
    const reason = String(r.close_reason || '').toLowerCase()
    const tpHit = reason.includes('tp') || reason.includes('take profit')
      || (tp > 0 && exit > 0 && (buy ? exit >= tp * 0.998 : exit <= tp * 1.002))
    return {
      id: `${r.account_id}:${r.ticket}`,
      trader: r.first_name || r.username || 'Treyder',
      demo: r.account_type !== 'live',
      symbol: r.symbol || '',
      buy,
      entry,
      exit,
      percent: entry > 0 && exit > 0 ? ((buy ? exit - entry : entry - exit) / entry) * 100 : null,
      tpHit,
      closedAt: Number(r.close_time) * 1000,
      copiers: await listCopiers(db, r.account_id, Number(r.ticket)),
    }
  }))
}
