// Build papkasini Netlify ga yuklaydi va doimiy HTTPS manzilni qaytaradi.
// NETLIFY_TOKEN — Netlify → User settings → Applications → Personal access tokens
import dns from 'node:dns'
import { readFile } from 'node:fs/promises'

dns.setDefaultResultOrder('ipv4first')

const token = process.env.NETLIFY_TOKEN
const zipPath = process.argv[2]
// Mavjud saytga redeploy: NETLIFY_SITE_ID. Bo'lmasa, birinchi marta yangi sayt yaratiladi.
const siteId = process.env.NETLIFY_SITE_ID || 'da0d2c81-765d-4e59-9e7f-c804768fab61'

if (!token || !zipPath) {
  console.error('NETLIFY_TOKEN va zip fayl kerak')
  process.exit(1)
}

const zip = await readFile(zipPath)
let lastError

for (let attempt = 0; attempt < 3; attempt++) {
  try {
    const endpoint = siteId
      ? `https://api.netlify.com/api/v1/sites/${siteId}/deploys`
      : 'https://api.netlify.com/api/v1/sites?name=liderfx-copytrade'
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/zip',
      },
      body: zip,
      signal: AbortSignal.timeout(60000),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(`${response.status}: ${data.message ?? JSON.stringify(data)}`)

    const publicUrl = siteId ? `https://${data.subdomain ?? 'liderfx-copytrade'}.netlify.app` : (data.ssl_url ?? data.url)
    console.log(`✅ Deploy qilindi: ${data.ssl_url ?? data.url ?? publicUrl}`)
    console.log(`Sayt: ${publicUrl}`)
    process.exit(0)
  } catch (error) {
    lastError = error
    await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)))
  }
}

console.error(`Deploy xatosi: ${lastError.message}`)
process.exit(1)
