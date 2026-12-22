// Foydali yopilgan treyder bitimlari lentasi: hamma foydalanuvchiga ochiq.
// Ataylab pul miqdori va lot qaytarilmaydi (treyder balansi oshkor bo'lmasin).
export async function listWins(db, limit = 100) {
  const rows = await db.all(
    `SELECT t.account_id, t.ticket, t.symbol, t.type, t.entry, t.tp, t.close_price, t.close_time, t.close_reason,
            a.account_type, u.first_name, u.username
     FROM trade_trackers t
     JOIN mt5_accounts a ON a.id = t.account_id
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.role = 'trader' AND COALESCE(t.is_copy, 0) = 0 AND t.close_time IS NOT NULL AND t.last_profit > 0
     ORDER BY t.close_time DESC LIMIT ?`, [limit])
  return rows.map((r) => {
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
    }
  })
}
