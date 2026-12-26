// Test uchun: Telegramga (va boshqa tashqi manzillarga) so'rov ketmaydi, chaqiruvlar faylga yoziladi.
import fs from 'node:fs'

const realFetch = globalThis.fetch
let messageId = 100

globalThis.fetch = async (input, options = {}) => {
  const url = String(input)
  if (/^http:\/\/(localhost|127\.0\.0\.1)/.test(url)) return realFetch(input, options)
  const method = url.split('/').pop()
  if (method === 'getUpdates') {
    await new Promise((resolve) => setTimeout(resolve, 500))
    return Response.json({ ok: true, result: [] })
  }
  const body = options.body instanceof FormData
    ? Object.fromEntries([...options.body].filter(([name]) => name !== 'chart.png'))
    : JSON.parse(options.body || '{}')
  const sent = method.startsWith('send') ? ++messageId : Number(body.message_id)
  fs.appendFileSync(process.env.FAKE_TG_LOG, JSON.stringify({ method, sent, body }) + '\n')
  return Response.json({ ok: true, result: { message_id: sent } })
}
