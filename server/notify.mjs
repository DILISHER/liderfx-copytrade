// Ixtiyoriy demo server: Telegram Bot API orqali xabar yuborish.
// Ishga tushirish: BOT_TOKEN=xxxx node server/notify.mjs
// So'rov: POST /notify  { "chatId": 123456789, "text": "Salom!" }

import http from 'node:http'

const TOKEN = process.env.BOT_TOKEN
const PORT = Number(process.env.PORT || 8787)
const SILENT = process.env.NOTIFICATION_SILENT !== 'false'

if (!TOKEN) {
  console.error('BOT_TOKEN muhit o\'zgaruvchisi kerak. @BotFather dan oling.')
  process.exit(1)
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  if (req.method !== 'POST' || req.url !== '/notify') {
    res.writeHead(404)
    res.end('Not found')
    return
  }

  let body = ''
  for await (const chunk of req) body += chunk

  try {
    const { chatId, text } = JSON.parse(body)
    if (!chatId || !text) throw new Error('chatId va text kerak')

    const response = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_notification: SILENT, disable_web_page_preview: true }),
    })
    const data = await response.json()

    res.writeHead(response.ok && data.ok ? 200 : 502, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: false, error: error.message }))
  }
})

server.listen(PORT, () => {
  console.log(`Notify server http://localhost:${PORT} da ishga tushdi`)
})
