// Ulangan qurilmalar va PIN tiklash kodi.
import crypto from 'node:crypto'

export const DEVICE_SCHEMA = `CREATE TABLE IF NOT EXISTS user_devices (
  user_id BIGINT NOT NULL,
  device_id TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, device_id)
)`

export function deviceLabel(userAgent, platform) {
  const ua = String(userAgent || '')
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Noma‘lum qurilma'
  const p = String(platform || '')
  const app = p && p !== 'unknown' ? 'Telegram' : /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Brauzer'
  return `${os} · ${app}`
}

// query(sql, params) -> rows. SQL "?" bilan yoziladi.
export function createDeviceStore(query) {
  const find = async (userId, deviceId) =>
    (await query('SELECT revoked FROM user_devices WHERE user_id = ? AND device_id = ?', [userId, deviceId]))[0]
  // Har bir so'rovda bazaga borib tekshirmaslik uchun ruxsat 30 soniya eslab turiladi.
  const active = new Map()
  const key = (userId, deviceId) => `${userId}:${deviceId}`
  return {
    // false — qurilma chiqarib tashlangan, kirishga ruxsat yo'q.
    async login(userId, deviceId, label) {
      const row = await find(userId, deviceId)
      if (row && Number(row.revoked)) return false
      const now = new Date().toISOString()
      await query(`INSERT INTO user_devices (user_id, device_id, label, created_at, last_seen) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, device_id) DO UPDATE SET label = excluded.label, last_seen = excluded.last_seen`,
        [userId, deviceId, label, now, now])
      return true
    },
    async isActive(userId, deviceId) {
      if ((active.get(key(userId, deviceId)) ?? 0) > Date.now()) return true
      const row = await find(userId, deviceId)
      const ok = Boolean(row) && !Number(row.revoked)
      if (ok) active.set(key(userId, deviceId), Date.now() + 30000)
      return ok
    },
    async touch(userId, deviceId) {
      await query('UPDATE user_devices SET last_seen = ? WHERE user_id = ? AND device_id = ?', [new Date().toISOString(), userId, deviceId])
    },
    async list(userId, currentId) {
      const rows = await query('SELECT device_id, label, created_at, last_seen, revoked FROM user_devices WHERE user_id = ? ORDER BY last_seen DESC', [userId])
      return rows.map((r) => ({
        id: r.device_id, label: r.label, createdAt: r.created_at, lastSeen: r.last_seen,
        revoked: Boolean(Number(r.revoked)), current: r.device_id === currentId,
      }))
    },
    async setRevoked(userId, deviceId, revoked) {
      if (!(await find(userId, deviceId))) return false
      await query('UPDATE user_devices SET revoked = ? WHERE user_id = ? AND device_id = ?', [revoked ? 1 : 0, userId, deviceId])
      active.delete(key(userId, deviceId))
      return true
    },
  }
}

// PIN unutilganda botga yuboriladigan 6 xonali kod: 5 daqiqa, 5 urinish, daqiqasiga bitta.
export function createPinCodes(now = () => Date.now()) {
  const codes = new Map()
  return {
    issue(userId) {
      const prev = codes.get(userId)
      if (prev && now() - prev.sentAt < 60000) return null
      const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0')
      codes.set(userId, { code, sentAt: now(), tries: 0 })
      return code
    },
    check(userId, code) {
      const entry = codes.get(userId)
      if (!entry || now() - entry.sentAt > 300000 || entry.tries >= 5) return false
      entry.tries++
      if (entry.code !== String(code)) return false
      codes.delete(userId)
      return true
    },
  }
}
