// MT5 account credential helpers: AES-256-GCM at rest, validation, masking.
// Key is derived from SESSION_SECRET (HKDF), so no extra env var is required.
// Passwords are never returned to the phone after linking and never logged.
import crypto from 'node:crypto'

const VERSION = 'v1'
const LABEL = 'liderfx-mt5-accounts'

export function deriveAccountKey(secret) {
  if (!secret || secret.length < 16) throw new Error('SESSION_SECRET juda qisqa')
  const bytes = crypto.hkdfSync('sha256', Buffer.from(secret, 'utf8'), Buffer.from(LABEL), Buffer.from('aes-256-gcm'), 32)
  return Buffer.from(bytes)
}

export function encryptText(text, key) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), ciphertext.toString('base64url')].join('.')
}

export function decryptText(payload, key) {
  const parts = String(payload).split('.')
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error('Shifrlangan qiymat formati noto‘g‘ri')
  const iv = Buffer.from(parts[1], 'base64url')
  const tag = Buffer.from(parts[2], 'base64url')
  const ciphertext = Buffer.from(parts[3], 'base64url')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}

export function maskLogin(login) {
  const value = String(login)
  if (value.length <= 4) return '*'.repeat(value.length)
  return `${value.slice(0, 2)}${'*'.repeat(Math.max(2, value.length - 4))}${value.slice(-2)}`
}

export function validateAccountInput(body = {}) {
  const login = String(body.login ?? '').trim()
  const server = String(body.server ?? '').trim()
  const password = String(body.password ?? '')
  const role = String(body.role ?? 'copier').trim().toLowerCase()
  const accountType = String(body.accountType ?? 'demo').trim().toLowerCase()

  if (!/^\d{4,12}$/.test(login)) return { ok: false, error: 'MT5 login 4-12 xonali raqam bo‘lishi kerak' }
  if (server.length < 2 || server.length > 64) return { ok: false, error: 'Server nomi 2-64 belgi bo‘lishi kerak' }
  if (password.length < 4 || password.length > 128) return { ok: false, error: 'Parol 4-128 belgi bo‘lishi kerak' }
  if (!['trader', 'copier'].includes(role)) return { ok: false, error: 'Rol: trader yoki copier' }
  if (!['demo', 'live', 'prop'].includes(accountType)) return { ok: false, error: 'Account turi: demo, live yoki prop' }
  if (accountType !== 'demo' && body.confirmLive !== true) return { ok: false, error: 'Real pul hisobi uchun tasdiq kerak' }

  return { ok: true, value: { login, server, password, role, accountType } }
}

// O‘suvchi lot: har `step` dollar balansga 0.01 lot (butun qismi), eng kami 0.01.
export function stepLot(balanceUsd, step) {
  if (!(balanceUsd > 0) || !(step > 0)) return 0.01
  return Math.max(0.01, Math.floor(balanceUsd / step + 1e-9) / 100)
}

export function validateCopySettings(body = {}) {
  const lotMode = String(body.lotMode ?? 'proportional').trim().toLowerCase()
  const lotValue = Number(body.lotValue ?? 0)
  const maxLot = Number(body.maxLot ?? 5)

  if (!['proportional', 'fixed', 'percent', 'step'].includes(lotMode)) {
    return { ok: false, error: 'lotMode: proportional, fixed, percent yoki step' }
  }
  if (lotMode === 'step') {
    // "O‘suvchi lot": lotValue — necha dollar balansga 0.01 lot.
    if (!Number.isFinite(lotValue) || lotValue < 50 || lotValue > 1000000) {
      return { ok: false, error: 'Qadam 50 dan 1 000 000 gacha bo‘lishi kerak' }
    }
  } else if (!Number.isFinite(lotValue) || lotValue < 0 || lotValue > 500) {
    return { ok: false, error: 'lotValue 0-500 oralig‘ida bo‘lishi kerak' }
  }
  if (!Number.isFinite(maxLot) || maxLot < 0.01 || maxLot > 1000) {
    return { ok: false, error: 'maxLot 0.01-1000 oralig‘ida bo‘lishi kerak' }
  }
  if (lotMode === 'fixed' && lotValue < 0.01) {
    return { ok: false, error: 'Belgilangan lot kamida 0.01 bo‘lishi kerak' }
  }
  if (lotMode === 'percent' && (lotValue <= 0 || lotValue > 500)) {
    return { ok: false, error: 'Foiz 1-500 oralig‘ida bo‘lishi kerak' }
  }
  return { ok: true, value: { lotMode, lotValue, maxLot } }
}

// Basket ulushlari: { treyderId: foiz }. Har biri 1–100, jami 100 dan oshmaydi.
export function validateFollowWeights(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'followWeights obyekt bo‘lishi kerak' }
  const out = {}
  let total = 0
  for (const [id, raw] of Object.entries(value)) {
    const weight = Number(raw)
    if (!/^[A-Za-z0-9-]{8,64}$/.test(id) || !Number.isFinite(weight) || weight < 1 || weight > 100) return { ok: false, error: 'followWeights: ulush 1 dan 100 gacha bo‘lishi kerak' }
    out[id] = weight
    total += weight
  }
  if (Object.keys(out).length > 20) return { ok: false, error: 'followWeights: ko‘pi bilan 20 ta' }
  if (total > 100.0001) return { ok: false, error: 'Basket ulushlari jami 100% dan oshmasin' }
  return { ok: true, value: out }
}

export function validateFollowList(value) {
  if (!Array.isArray(value)) return { ok: false, error: 'followTraderIds massiv bo‘lishi kerak' }
  const out = []
  for (const item of value) {
    const id = String(item ?? '').trim()
    if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return { ok: false, error: 'followTraderIds: noto‘g‘ri id' }
    if (!out.includes(id)) out.push(id)
  }
  if (out.length > 20) return { ok: false, error: 'followTraderIds: ko‘pi bilan 20 ta' }
  return { ok: true, value: out }
}
