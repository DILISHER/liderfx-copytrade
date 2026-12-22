import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateRegistration } from './registration.mjs'

const good = { role: 'trader', firstName: 'Ali', lastName: 'Karimov', email: 'ali@gmail.com', age: 25, password: 'x' }

test('to‘g‘ri ma’lumot saqlanadi, begona maydon tashlanadi', () => {
  const result = validateRegistration(good)
  assert.equal(result.ok, true)
  assert.equal(result.value.firstName, 'Ali')
  assert.equal('password' in result.value, false)
})

test('xato ism, yosh va email rad etiladi', () => {
  for (const patch of [{ firstName: 'Al' }, { lastName: '123' }, { age: 17 }, { age: '' }, { email: 'a@b' }]) {
    assert.equal(validateRegistration({ ...good, ...patch }).ok, false, JSON.stringify(patch))
  }
  assert.equal(validateRegistration(null).ok, false)
})
