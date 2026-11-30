// BOT_TOKEN muhit o'zgaruvchisidagi botni Telegram API orqali tekshiradi.
// Token hech qachon chop etilmaydi.
const token = process.env.BOT_TOKEN
if (!token) {
  console.error('BOT_TOKEN topilmadi')
  process.exit(1)
}

const response = await fetch(`https://api.telegram.org/bot${token}/getMe`)
const data = await response.json()

if (!data.ok) {
  console.error(`Bot tekshiruvi muvaffaqiyatsiz: ${data.description}`)
  process.exit(1)
}

const bot = data.result
console.log(`✅ Bot topildi: @${bot.username} · ${bot.first_name} · ID ${bot.id}`)
console.log(`Mini App havolasini BotFather /newapp orqali o'rnating.`)
