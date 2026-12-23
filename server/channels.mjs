// Treyder bitimlarini uning Telegram kanallariga uzatish. query(sql, params) -> rows; tg(method, payload) -> Bot API.
import { fmtClock, fmtPrice } from './bot.mjs'

export const CHANNEL_SCHEMA = `CREATE TABLE IF NOT EXISTS trader_channels (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  title TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, chat_id)
)`
export const MAX_CHANNELS = 10

// Kanalga faqat signal ketadi: lot, pul va hisob raqami yozilmaydi.
export function channelPost(pos) {
  const sell = Number(pos.type) === 1
  const level = (v) => (Number(v) > 0 ? fmtPrice(v) : 'qo‘yilmagan')
  return [
    `${sell ? '🔴' : '🟢'} ${pos.symbol} — ${sell ? 'SELL (sotish)' : 'BUY (sotib olish)'}`,
    `Kirish: ${fmtPrice(pos.price_open)}`,
    `SL: ${level(pos.sl)}`,
    `TP: ${level(pos.tp)}`,
    `Vaqt: ${fmtClock(Number(pos.time) > 0 ? Number(pos.time) * 1000 : Date.now())}`,
  ].join('\n')
}

const isAdmin = (m) => m?.status === 'creator' || m?.status === 'administrator'
export const botCanPost = (m) => m?.status === 'administrator' && m.can_post_messages === true

export function createChannels(query, tg) {
  let botId = null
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

  return {
    list,
    link,
    setEnabled: (userId, chatId, on) => query('UPDATE trader_channels SET enabled = ? WHERE user_id = ? AND chat_id = ?', [on ? 1 : 0, userId, chatId]),
    remove: (userId, chatId) => query('DELETE FROM trader_channels WHERE user_id = ? AND chat_id = ?', [userId, chatId]),
    removeChat: (chatId) => query('DELETE FROM trader_channels WHERE chat_id = ?', [chatId]),
    async post(userId, text) {
      for (const channel of await list(userId)) {
        if (!channel.enabled) continue
        try {
          // Adminlikdan chiqarilgan bo'lsa, kanalga endi yubormaymiz.
          if (!(await owns(Number(channel.chatId), userId))) continue
          await tg('sendMessage', { chat_id: Number(channel.chatId), text })
        } catch (error) { console.error('[kanal] yuborilmadi:', error.message) }
      }
    },
  }
}
