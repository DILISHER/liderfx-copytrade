// DATABASE_URL bilan Postgres ulanish + tables + roundtrip + cleanup. Secret chop etilmaydi.
import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.error('DATABASE_URL kerak')
  process.exit(1)
}

const pool = new Pool({
  connectionString,
  ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 5_000,
  query_timeout: 30_000,
  statement_timeout: 30_000,
  max: 1,
})
console.log('Postgresga ulanmoqda…')
const testUserId = 987654321

try {
  await pool.query('SELECT 1')
  console.log('✅ SELECT 1; jadvallar tekshirilmoqda…')
  const tables = await pool.query(`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename IN ('users', 'app_state')
    ORDER BY tablename
  `)
  const names = tables.rows.map((r) => r.tablename)
  if (!names.includes('users') || !names.includes('app_state')) {
    throw new Error(`Migration topilmadi: ${names.join(',') || 'tables yo‘q'}`)
  }

  await pool.query(`
    INSERT INTO users (id, username, first_name, updated_at)
    VALUES ($1, 'postgres-smoke', 'Postgres', CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET username=excluded.username, updated_at=CURRENT_TIMESTAMP
  `, [testUserId])
  await pool.query(`
    INSERT INTO app_state (user_id, key, value, updated_at)
    VALUES ($1, 'ct_balance_v1', '4321.98', CURRENT_TIMESTAMP)
    ON CONFLICT(user_id, key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP
  `, [testUserId])
  const result = await pool.query('SELECT value FROM app_state WHERE user_id=$1 AND key=$2', [testUserId, 'ct_balance_v1'])
  if (Number(result.rows[0]?.value) !== 4321.98) throw new Error('app_state roundtrip noto‘g‘ri')

  console.log(`✅ Postgres smoke: SELECT 1, tables=${names.join(',')}, app_state=4321.98, cleanup`)
} finally {
  await pool.query('DELETE FROM app_state WHERE user_id=$1', [testUserId]).catch(() => {})
  await pool.query('DELETE FROM users WHERE id=$1', [testUserId]).catch(() => {})
  await pool.end().catch(() => {})
}
