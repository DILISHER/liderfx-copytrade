// Bot API test signal. NOT MT5 order, NOT MT5 relay. BOT_TOKEN env; token chop etilmaydi.
const token = process.env.BOT_TOKEN
const chatId = process.env.TELEGRAM_CHAT_ID || '755196318'

if (!token) {
  console.error('BOT_TOKEN kerak')
  process.exit(1)
}

const now = new Date().toISOString()
const text = `🧪 <b>TEST SIGNAL</b> · own MT5 relay scaffold
Trader: Maxmudov Temur
Symbol: EUR/USD
Side: BUY
Lot: 0.01
Trade ID: test-${Date.now()}
Open price: 1.0894
Current price: 1.0895
SL: 1.0850
TP: 1.0980
Expected price: 1.0980
Modified time: ${now}
Mode: <b>DRY_RUN / NOT MT5</b>`

const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_notification: true, disable_web_page_preview: true }),
  signal: AbortSignal.timeout(15000),
})
const data = await response.json().catch(() => ({}))
if (!response.ok || !data.ok) {
  console.error(`Xabar yuborilmadi: ${data.description ?? response.status}`)
  process.exit(1)
}
console.log('✅ Test signal botga yuborildi · NOT MT5 · DRY_RUN')
