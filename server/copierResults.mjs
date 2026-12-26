// Treyderdan nusxa olayotganlarning oxirgi 30 kundagi natijasi: faqat sonlar (pul summasi chiqmaydi).
// Nusxa bitim treyder ticketi (source_ticket) orqali aynan shu treyderga bog'lanadi; demo hisoblar sanalmaydi.
export const COPIER_DAYS = 30

export async function copierResults(db, traderAccountId, now = Date.now()) {
  const since = Math.floor(now / 1000) - COPIER_DAYS * 86400
  const rows = await db.all(
    `SELECT c.account_id, SUM(c.last_profit) AS profit
     FROM trade_trackers c
     JOIN trade_trackers s ON s.account_id = ? AND s.ticket = c.source_ticket
     JOIN mt5_accounts a ON a.id = c.account_id
     WHERE c.close_time >= ? AND c.account_id <> ? AND a.role = 'copier' AND COALESCE(a.trade_mode, '') <> 'demo'
     GROUP BY c.account_id`,
    [traderAccountId, since, traderAccountId],
  )
  return { total: rows.length, profitable: rows.filter((r) => Number(r.profit) > 0).length, days: COPIER_DAYS }
}
