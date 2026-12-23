import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { CHANNEL_SCHEMA, channelPost, createChannels } from './channels.mjs'

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec(CHANNEL_SCHEMA)
  const sent = []
  const chats = { '@kanal_a': -1001, '@kanal_b': -1002 }
  const admins = { [-1001]: [1], [-1002]: [1] }
  const tg = async (method, p) => {
    if (method === 'getMe') return { id: 99 }
    if (method === 'getChat') return { id: chats[p.chat_id], type: 'channel', title: p.chat_id }
    if (method === 'getChatMember') {
      if (p.user_id === 99) return { status: 'administrator', can_post_messages: true }
      return { status: admins[p.chat_id].includes(p.user_id) ? 'administrator' : 'member' }
    }
    sent.push(p.chat_id)
    return {}
  }
  return { sent, admins, channels: createChannels(async (sql, p) => db.prepare(sql).all(...p), tg) }
}

test('faqat o‘z kanali ulanadi, post yoqilgan kanallarga ketadi', async () => {
  const { channels, sent, admins } = setup()
  assert.equal((await channels.link(2, '@kanal_a')).ok, false) // admin emas
  assert.equal((await channels.link(1, 't.me/kanal_a')).ok, true)
  assert.equal((await channels.link(1, 'kanal_b')).ok, true)
  await channels.post(1, 'x')
  assert.deepEqual(sent.splice(0), [-1001, -1002])
  await channels.setEnabled(1, -1001, false)
  await channels.post(1, 'x')
  assert.deepEqual(sent.splice(0), [-1002])
  admins[-1002] = [] // adminlikdan chiqarildi
  await channels.post(1, 'x')
  assert.deepEqual(sent, [])
})

test('yopiq kanal post havolasi bilan ulanadi, taklif havolasi rad etiladi', async () => {
  const { channels } = setup()
  assert.match((await channels.link(1, 'https://t.me/+AbCdEf123')).error, /Taklif havolasi/)
  const asked = []
  const tg = async (method, p) => {
    if (method === 'getChat') { asked.push(p.chat_id); throw new Error('yo‘q') }
    return {}
  }
  await createChannels(async () => [], tg).link(1, 'https://t.me/c/1234567890/15')
  assert.deepEqual(asked, ['-1001234567890'])
})

test('post matnida lot va pul yo‘q', () => {
  const text = channelPost({ symbol: 'XAUUSD', type: 1, price_open: 3561.2, sl: 0, tp: 3500, volume: 0.77, profit: 912, time: 1 })
  assert.match(text, /SELL/)
  assert.match(text, /SL: qo‘yilmagan/)
  assert.doesNotMatch(text, /0\.77|912/)
})
