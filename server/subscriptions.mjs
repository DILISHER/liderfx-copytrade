// Treyderga oylik obuna (to‘lov usuli hali ulanmagan: record() shu usul uchun). query(sql, params) -> rows; SQL "?" bilan.
export const SUB_SCHEMAS = [
  'CREATE TABLE IF NOT EXISTS trader_prices (account_id TEXT PRIMARY KEY, price INTEGER NOT NULL)',
  `CREATE TABLE IF NOT EXISTS sub_payments (
    payment_id TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    account_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at TEXT NOT NULL
  )`,
]
export const PERIOD_SECONDS = 2592000 // obuna muddati: 30 kun

export function createSubscriptions(query, now = () => Date.now()) {
  const price = async (accountId) => Number((await query('SELECT price FROM trader_prices WHERE account_id = ?', [accountId]))[0]?.price ?? 0)
  const paidUntil = async (userId, accountId) => Number((await query('SELECT MAX(expires_at) AS e FROM sub_payments WHERE user_id = ? AND account_id = ?', [userId, accountId]))[0]?.e ?? 0)
  return {
    price,
    paidUntil,
    async setPrice(accountId, price) {
      if (!Number.isInteger(price) || price < 0 || price > 10000) return false
      await query('INSERT INTO trader_prices (account_id, price) VALUES (?, ?) ON CONFLICT(account_id) DO UPDATE SET price = excluded.price', [accountId, price])
      return true
    },
    // Narx belgilanmagan yoki o'z hisobi bo'lsa ochiq.
    async hasAccess(userId, accountId, ownerId) {
      if (Number(userId) === Number(ownerId)) return true
      return (await price(accountId)) === 0 || (await paidUntil(userId, accountId)) > now()
    },
    // Pullik, lekin shu foydalanuvchi obuna bo'lmagan treyder hisoblari.
    async lockedFor(userId) {
      const rows = await query(`SELECT p.account_id FROM trader_prices p JOIN mt5_accounts a ON a.id = p.account_id
        WHERE p.price > 0 AND a.user_id <> ?
          AND NOT EXISTS (SELECT 1 FROM sub_payments s WHERE s.account_id = p.account_id AND s.user_id = ? AND s.expires_at > ?)`, [userId, userId, now()])
      return rows.map((r) => r.account_id)
    },
    // Telegram bir xil to'lovni qayta yuborsa ham bir marta yoziladi.
    async record({ paymentId, userId, accountId, amount, expiresAt }) {
      const rows = await query(`INSERT INTO sub_payments (payment_id, user_id, account_id, amount, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(payment_id) DO NOTHING RETURNING payment_id`,
        [paymentId, userId, accountId, amount, expiresAt ?? now() + PERIOD_SECONDS * 1000, new Date(now()).toISOString()])
      return rows.length > 0
    },
  }
}
