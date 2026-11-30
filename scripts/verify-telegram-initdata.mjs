// Real Telegram WebApp.initData ni server-side tekshiradi.
// BOT_TOKEN va TELEGRAM_INIT_DATA faqat env; qiymatlar chop etilmaydi.
import { isValid, parse } from '@telegram-apps/init-data-node'

const token = process.env.BOT_TOKEN
const initData = process.env.TELEGRAM_INIT_DATA
const expiresIn = Number(process.env.INIT_DATA_TTL_SECONDS || 86400)

if (!token || !initData) {
  console.error('BOT_TOKEN va TELEGRAM_INIT_DATA kerak')
  process.exit(1)
}

const valid = isValid(initData, token, { expiresIn })
if (!valid) {
  console.error('❌ initData yaroqsiz: hash/auth_date/bot token mos kelmayapti yoki muddati tugagan')
  process.exit(1)
}

const parsed = parse(initData)
console.log('✅ Real initData tekshiruvi o‘tdi')
console.log(`user id: ${parsed.user?.id ?? 'yo‘q'}`)
console.log(`auth_date: ${parsed.auth_date?.toISOString?.() ?? parsed.auth_date}`)
console.log(`initData uzunligi: ${initData.length}`)
// Maxfiy token va to'liq initData chop etilmaydi.
