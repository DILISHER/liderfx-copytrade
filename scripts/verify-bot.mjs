// Bot sozlamalarini tasdiqlaydi: menyu tugmasi va buyruqlar.
import dns from 'node:dns'
dns.setDefaultResultOrder('ipv4first')

const token = process.env.BOT_TOKEN
if (!token) {
  console.error('BOT_TOKEN topilmadi')
  process.exit(1)
}

async function api(method, body = {}) {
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

const menu = await api('getChatMenuButton')
const commands = await api('getMyCommands')
console.log(`Menyu tugmasi: ${menu.type} — ${menu.text ?? ''}`)
console.log(`Web App URL: ${menu.web_app?.url ?? 'yo\'q'}`)
console.log(`Buyruqlar: ${commands.map(c => '/' + c.command).join(', ')}`)
