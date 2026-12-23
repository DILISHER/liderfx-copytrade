import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { CHANNEL_POST_SCHEMA, CHANNEL_SCHEMA, createChannels } from './channels.mjs'

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec(CHANNEL_SCHEMA)
  db.exec(CHANNEL_POST_SCHEMA)
  const sent = []
  const log = []
  let nextId = 0
  const media = {
    send: async (chat, msg, replyTo) => { sent.push(chat); log.push(['send', chat, msg.caption, replyTo]); return ++nextId },
    edit: async (chat, id, msg) => { log.push(['edit', chat, msg.caption, id]) },
  }
  const chats = { '@kanal_a': -1001, '@kanal_b': -1002 }
  const admins = { [-1001]: [1], [-1002]: [1] }
  const tg = async (method, p) => {
    if (method === 'getMe') return { id: 99 }
    if (method === 'getChat') return { id: chats[p.chat_id], type: 'channel', title: p.chat_id }
    if (method === 'getChatMember') {
      if (p.user_id === 99) return { status: 'administrator', can_post_messages: true }
      return { status: admins[p.chat_id].includes(p.user_id) ? 'administrator' : 'member' }
    }
    return {}
  }
  return { sent, log, admins, channels: createChannels(async (sql, p) => db.prepare(sql).all(...p), tg, media) }
}

test('faqat o‘z kanali ulanadi, post yoqilgan kanallarga ketadi', async () => {
  const { channels, sent, admins } = setup()
  assert.equal((await channels.link(2, '@kanal_a')).ok, false) // admin emas
  assert.equal((await channels.link(1, 't.me/kanal_a')).ok, true)
  assert.equal((await channels.link(1, 'kanal_b')).ok, true)
  await channels.publish(1, 'open', { accountId: 'a', ticket: 1 }, { caption: 'x' })
  assert.deepEqual(sent.splice(0), [-1001, -1002])
  await channels.setEnabled(1, -1001, false)
  await channels.publish(1, 'open', { accountId: 'a', ticket: 1 }, { caption: 'x' })
  assert.deepEqual(sent.splice(0), [-1002])
  admins[-1002] = [] // adminlikdan chiqarildi
  await channels.publish(1, 'open', { accountId: 'a', ticket: 1 }, { caption: 'x' })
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

test('ochilish, tahrir va yopilish bitta xabar zanjirida ketadi', async () => {
  const { channels, log } = setup()
  await channels.link(1, '@kanal_a')
  const key = { accountId: 'a', ticket: 7 }
  void channels.publish(1, 'open', key, { caption: 'ochildi' })
  void channels.publish(1, 'edit', key, { caption: 'yangi SL' })
  await channels.publish(1, 'close', key, { caption: 'yopildi' })
  assert.deepEqual(log, [['send', -1001, 'ochildi', null], ['edit', -1001, 'yangi SL', 1], ['send', -1001, 'yopildi', 1]])
})
