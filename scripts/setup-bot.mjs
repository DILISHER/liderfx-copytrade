// Botning menyu tugmasini Mini App ga ulaydi.
// Ishga tushirish: BOT_TOKEN=... node scripts/setup-bot.mjs https://xxx.pinggy-free.link
import dns from 'node:dns'
dns.setDefaultResultOrder('ipv4first')

const token = process.env.BOT_TOKEN
const url = process.argv[2]

if (!token || !url) {
  console.error('BOT_TOKEN va Web App URL kerak')
  process.exit(1)
}

async function api(method, body) {
  let lastError
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      })
      const data = await response.json()
      if (!data.ok) throw new Error(`${method}: ${data.description}`)
      return data.result
    } catch (error) {
      lastError = error
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)))
    }
  }
  throw lastError
}

const menu = await api('setChatMenuButton', {
  menu_button: { type: 'web_app', text: 'CopyTrade ni ochish', web_app: { url } },
})
const commands = await api('setMyCommands', {
  commands: [
    { command: 'start', description: 'CopyTrade Mini App ni ochish' },
    { command: 'help', description: 'Yordam' },
  ],
  language_code: 'uz',
})

console.log(`✅ Menyu tugmasi o'rnatildi: ${menu ? 'web_app' : 'yo\'q'}`)
console.log(`✅ Buyruqlar o'rnatildi (Telegram tasdiqladi)`)
