import test from 'node:test'
import assert from 'node:assert/strict'
import { isValid, parse, sign } from '@telegram-apps/init-data-node'

const TOKEN = 'TEST_TOKEN'

test('telegram initData signed data is valid and parsed', () => {
  const signed = sign({ user: { id: 123, first_name: 'Ali' } }, TOKEN, new Date())
  assert.equal(isValid(signed, TOKEN, { expiresIn: 86400 }), true)
  assert.equal(parse(signed).user?.id, 123)
})

test('tampered initData is invalid', () => {
  const signed = sign({ user: { id: 123, first_name: 'Ali' } }, TOKEN, new Date())
  const tampered = signed.replace('first_name%22%3A%22Ali', 'first_name%22%3A%22Mallory')
  assert.equal(isValid(tampered, TOKEN, { expiresIn: 86400 }), false)
})

test('wrong token is invalid', () => {
  const signed = sign({ user: { id: 123, first_name: 'Ali' } }, TOKEN, new Date())
  assert.equal(isValid(signed, 'OTHER_TOKEN', { expiresIn: 86400 }), false)
})
