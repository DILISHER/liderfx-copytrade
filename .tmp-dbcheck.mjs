import pg from 'pg'
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
const r = await pool.query('SELECT user_id, key, value, updated_at FROM app_state WHERE user_id = $1 ORDER BY key', [755196318])
for (const row of r.rows) {
  const value = row.value
  console.log('KEY', row.key, 'len', value?.length, 'head', String(value).slice(0, 700))
}
await pool.end()
