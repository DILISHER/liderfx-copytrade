import { test } from 'node:test'
import assert from 'node:assert/strict'
import { traderAbout, validateRegistration } from './registration.mjs'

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

test('Treyder haqida: faqat treyderga, kontaktlar olib tashlanadi', () => {
  assert.equal(traderAbout({ role: 'copy_trader', results: 'x' }), null)
  const about = traderAbout({ role: 'trader', tradingSince: '2023', results: 'ROI 40%, 2021 - 2024 @trader_uz t.me/abc +998 90 123 45 67', propCompanies: 'FTMO', signalType: 'Scalping' })
  assert.equal(about.results, 'ROI 40%, 2021 - 2024')
  assert.equal(about.propCompanies, 'FTMO')
  assert.equal(about.tradingSince, '2023')
  assert.equal(about.risk, '')
})
