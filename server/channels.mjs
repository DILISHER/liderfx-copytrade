// Treyder bitimlarini uning Telegram kanallariga uzatish. query(sql, params) -> rows; tg(method, payload) -> Bot API.
export const CHANNEL_SCHEMA = `CREATE TABLE IF NOT EXISTS trader_channels (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  title TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, chat_id)
)`
// Kanaldagi xabar id'lari: SL/TP o'zgarsa o'sha xabar tahrirlanadi, yopilsa unga javob beriladi.
export const CHANNEL_POST_SCHEMA = `CREATE TABLE IF NOT EXISTS channel_posts (
  chat_id BIGINT NOT NULL,
  account_id TEXT NOT NULL,
  ticket BIGINT NOT NULL,
  message_id BIGINT NOT NULL,
  PRIMARY KEY (chat_id, account_id, ticket)
)`
export const MAX_CHANNELS = 10


const isAdmin = (m) => m?.status === 'creator' || m?.status === 'administrator'
export const botCanPost = (m) => m?.status === 'administrator' && m.can_post_messages === true

// media.send(chatId, msg, replyTo) -> message_id; media.edit(chatId, messageId, msg). msg — botdagi xabarning o'zi.
export function createChannels(query, tg, media) {
  let botId = null
  const chains = new Map()
  const getBotId = async () => (botId ??= (await tg('getMe', {})).id)
  const owns = async (chatId, userId) => isAdmin(await tg('getChatMember', { chat_id: chatId, user_id: userId }))

  const list = async (userId) => (await query('SELECT chat_id, title, enabled FROM trader_channels WHERE user_id = ? ORDER BY title', [userId]))
    .map((r) => ({ chatId: String(r.chat_id), title: r.title, enabled: Boolean(r.enabled) }))

  // Faqat o'zi admin bo'lgan kanalni ulash mumkin — birovning kanaliga post ketmasligi uchun.
  async function link(userId, ref) {
    const raw = String(ref ?? '').trim()
    if (/t\.me\/(\+|joinchat\/)/i.test(raw)) return { ok: false, error: 'Taklif havolasi bilan bo‘lmaydi. Botni admin qiling yoki kanaldagi post havolasini yuboring' }
    // Yopiq kanal posti: t.me/c/<id>/<post>
    const post = raw.match(/t\.me\/c\/(\d{5,})(\/|$)/i)
    const name = (post ? `-100${post[1]}` : raw).replace(/^(https?:\/\/)?t\.me\//i, '@').replace(/^(?=[A-Za-z])/, '@')
    if (!/^(@[A-Za-z0-9_]{4,32}|-100\d{5,})$/.test(name)) return { ok: false, error: 'Kanal @username’ini yoki post havolasini yozing' }
    let chat
    try {
      chat = await tg('getChat', { chat_id: name })
      if (chat.type !== 'channel') return { ok: false, error: 'Bu kanal emas' }
      if (!botCanPost(await tg('getChatMember', { chat_id: chat.id, user_id: await getBotId() }))) return { ok: false, error: 'Avval botni kanalga admin qiling (post yozish ruxsati bilan)' }
      if (!(await owns(chat.id, userId))) return { ok: false, error: 'Siz bu kanal admini emassiz' }
    } catch { return { ok: false, error: 'Kanal topilmadi. Botni kanalga admin qilganingizni tekshiring' } }
    const current = await list(userId)
    if (current.length >= MAX_CHANNELS && !current.some((c) => c.chatId === String(chat.id))) return { ok: false, error: `Ko‘pi bilan ${MAX_CHANNELS} ta kanal` }
    await query('INSERT INTO trader_channels (user_id, chat_id, title) VALUES (?, ?, ?) ON CONFLICT(user_id, chat_id) DO UPDATE SET title = excluded.title',
      [userId, chat.id, chat.title ?? name])
    return { ok: true, title: chat.title ?? name }
  }

  const savedId = async (chatId, key) => (await query('SELECT message_id FROM channel_posts WHERE chat_id = ? AND account_id = ? AND ticket = ?', [chatId, key.accountId, key.ticket]))[0]?.message_id
  const saveId = (chatId, key, messageId) => query('INSERT INTO channel_posts (chat_id, account_id, ticket, message_id) VALUES (?, ?, ?, ?) ON CONFLICT(chat_id, account_id, ticket) DO UPDATE SET message_id = excluded.message_id', [chatId, key.accountId, key.ticket, messageId])

  async function deliver(userId, kind, key, msg, fallback) {
    for (const channel of await list(userId)) {
      if (!channel.enabled) continue
      const chatId = Number(channel.chatId)
      try {
        // Adminlikdan chiqarilgan bo'lsa, kanalga endi yubormaymiz.
        if (!(await owns(chatId, userId))) continue
        const prev = Number(await savedId(chatId, key)) || null
        if (kind === 'edit' && prev) {
          try { await media.edit(chatId, prev, msg); continue } catch (error) { console.error('[kanal] tahrirlanmadi:', error.message) }
        }
        const sent = await media.send(chatId, kind === 'edit' ? fallback ?? msg : msg, kind === 'close' ? prev : null)
        if (kind !== 'close' && sent) await saveId(chatId, key, sent)
      } catch (error) { console.error('[kanal] yuborilmadi:', error.message) }
    }
  }

  // Bitta bitimning xabarlari tartib bilan ketadi (ochilish → tahrir → yopilish).
  function publish(userId, kind, key, msg, fallback) {
    const id = `${key.accountId}:${key.ticket}`
    const run = (chains.get(id) ?? Promise.resolve()).then(() => deliver(userId, kind, key, msg, fallback))
      .catch((error) => console.error('[kanal] xato:', error.message))
    chains.set(id, run)
    void run.then(() => { if (chains.get(id) === run) chains.delete(id) })
    return run
  }

  return {
    list,
    link,
    publish,
    setEnabled: (userId, chatId, on) => query('UPDATE trader_channels SET enabled = ? WHERE user_id = ? AND chat_id = ?', [on ? 1 : 0, userId, chatId]),
    remove: (userId, chatId) => query('DELETE FROM trader_channels WHERE user_id = ? AND chat_id = ?', [userId, chatId]),
    removeChat: (chatId) => query('DELETE FROM trader_channels WHERE chat_id = ?', [chatId]),
  }
}
