import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { DEVICE_SCHEMA, createDeviceStore, createPinCodes, deviceLabel } from './security.mjs'

test('chiqarib tashlangan qurilma qayta kira olmaydi, ruxsat berilsa kiradi', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(DEVICE_SCHEMA)
  const store = createDeviceStore(async (sql, p) => db.prepare(sql).all(...p))
  assert.equal(await store.login(1, 'a', 'iPhone · Telegram'), true)
  assert.equal(await store.login(1, 'b', 'Windows · Chrome'), true)
  assert.equal(await store.isActive(1, 'b'), true)
  assert.equal(await store.setRevoked(2, 'b', true), false) // boshqa foydalanuvchi
  await store.setRevoked(1, 'b', true)
  assert.equal(await store.isActive(1, 'b'), false)
  assert.equal(await store.login(1, 'b', 'x'), false)
  assert.equal((await store.list(1, 'a')).find((d) => d.current).id, 'a')
  await store.setRevoked(1, 'b', false)
  assert.equal(await store.login(1, 'b', 'x'), true)
})

test('PIN tiklash kodi: bir martalik, urinishlar cheklangan, muddati bor', () => {
  let t = 1000000
  const pins = createPinCodes(() => t)
  const code = pins.issue(1)
  assert.match(code, /^\d{6}$/)
  assert.equal(pins.issue(1), null)
  assert.equal(pins.check(1, code), true)
  assert.equal(pins.check(1, code), false)
  t += 61000
  const second = pins.issue(1)
  for (let i = 0; i < 5; i++) pins.check(1, 'xxxxxx')
  assert.equal(pins.check(1, second), false)
  t += 61000
  const third = pins.issue(1)
  t += 301000
  assert.equal(pins.check(1, third), false)
})

test('qurilma nomi', () => {
  assert.equal(deviceLabel('Mozilla (iPhone; CPU)', 'ios'), 'iPhone · Telegram')
  assert.equal(deviceLabel('Mozilla (Windows NT) Chrome/1', 'unknown'), 'Windows · Chrome')
})
