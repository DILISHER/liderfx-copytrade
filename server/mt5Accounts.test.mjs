import test from 'node:test'
import assert from 'node:assert/strict'
import { deriveAccountKey, encryptText, decryptText, maskLogin, validateAccountInput, validateCopySettings, validateFollowList, stepLot } from './mt5-accounts.mjs'

const KEY = deriveAccountKey('test-session-secret-0123456789')

test('MT5 parol AES-256-GCM bilan shifrlanadi va qaytadi', () => {
  const payload = encryptText('SuperSecret!123', KEY)
  assert.match(payload, /^v1\./)
  assert.equal(payload.includes('SuperSecret'), false)
  assert.equal(decryptText(payload, KEY), 'SuperSecret!123')
})

test('boshqa kalit bilan ochilmaydi', () => {
  const payload = encryptText('secret', KEY)
  const other = deriveAccountKey('other-session-secret-9876543210')
  assert.throws(() => decryptText(payload, other))
})

test('o‘zgartirilgan shifr matn rad etiladi', () => {
  const payload = encryptText('secret', KEY)
  const parts = payload.split('.')
  parts[3] = Buffer.from('boshqa').toString('base64url')
  assert.throws(() => decryptText(parts.join('.'), KEY))
})

test('login niqoblanadi', () => {
  assert.equal(maskLogin('51234567'), '51****67')
  assert.equal(maskLogin('1234'), '****')
})

test('account input validatsiyasi', () => {
  const good = validateAccountInput({ login: '51234567', server: 'Broker-Demo', password: 'secret123', role: 'trader', accountType: 'demo' })
  assert.equal(good.ok, true)
  assert.equal(good.value.role, 'trader')

  assert.equal(validateAccountInput({ login: 'abc', server: 'x', password: '1' }).ok, false)
  assert.equal(validateAccountInput({ login: '51234567', server: 'Broker', password: 'secret123', role: 'admin' }).ok, false)
  assert.equal(validateAccountInput({ login: '51234567', server: 'Broker', password: 'secret123', accountType: 'real' }).ok, false)
})

test('copy sozlamalari validatsiyasi', () => {
  const proportional = validateCopySettings({ lotMode: 'proportional', lotValue: 0, maxLot: 5 })
  assert.equal(proportional.ok, true)

  const fixed = validateCopySettings({ lotMode: 'fixed', lotValue: 0.07, maxLot: 2 })
  assert.equal(fixed.ok, true)
  assert.equal(fixed.value.lotValue, 0.07)

  const percent = validateCopySettings({ lotMode: 'percent', lotValue: 50, maxLot: 5 })
  assert.equal(percent.ok, true)

  assert.equal(validateCopySettings({ lotMode: 'fixed', lotValue: 0, maxLot: 5 }).ok, false)
  assert.equal(validateCopySettings({ lotMode: 'percent', lotValue: 0, maxLot: 5 }).ok, false)
  assert.equal(validateCopySettings({ lotMode: 'nonsense', lotValue: 1, maxLot: 5 }).ok, false)
  assert.equal(validateCopySettings({ lotMode: 'fixed', lotValue: 1, maxLot: 0 }).ok, false)
})

test('follow ro‘yxati validatsiyasi', () => {
  assert.deepEqual(validateFollowList(['a1234567-uuid', 'a1234567-uuid', 'b1234567-uuid']), { ok: true, value: ['a1234567-uuid', 'b1234567-uuid'] })
  assert.deepEqual(validateFollowList([]), { ok: true, value: [] })
  assert.equal(validateFollowList('x').ok, false)
  assert.equal(validateFollowList(['short']).ok, false)
  assert.equal(validateFollowList(Array.from({ length: 21 }, (_, i) => `id-${i}-12345678`)).ok, false)
})

test('live hisob tasdiq (confirmLive) talab qiladi', () => {
  const base = { login: '12345678', server: 'Broker-Live', password: 'secret123', role: 'copier', accountType: 'live' }
  assert.equal(validateAccountInput(base).ok, false)
  assert.equal(validateAccountInput({ ...base, confirmLive: true }).ok, true)
  assert.equal(validateAccountInput({ ...base, accountType: 'prop' }).ok, false)
  assert.equal(validateAccountInput({ ...base, accountType: 'demo', confirmLive: false }).ok, true)
})

test('o‘suvchi lot: har qadamga 0.01, eng kami 0.01', () => {
  assert.deepEqual([0, 499, 500, 1750, 5000].map((b) => stepLot(b, 500)), [0.01, 0.01, 0.01, 0.03, 0.1])
  assert.equal(validateCopySettings({ lotMode: 'step', lotValue: 1000 }).ok, true)
  assert.equal(validateCopySettings({ lotMode: 'step', lotValue: 10 }).ok, false)
})
