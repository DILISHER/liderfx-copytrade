// Mahalliy dev serverni HTTPS orqali ochib beradi (Telegram Mini App uchun).
import localtunnel from 'localtunnel'

const tunnel = await localtunnel({ port: 5173 })
console.log(`🌐 Tunnel manzili: ${tunnel.url}`)

tunnel.on('close', () => {
  console.log('Tunnel yopildi')
  process.exit(1)
})

process.on('SIGTERM', () => tunnel.close())
setInterval(() => {}, 60_000)
