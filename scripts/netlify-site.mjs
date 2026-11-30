// Sayt holatini ko'rsatadi va kirish himoyasini o'chiradi.
import dns from 'node:dns'
dns.setDefaultResultOrder('ipv4first')

const token = process.env.NETLIFY_TOKEN
const siteId = process.argv[2] ?? 'da0d2c81-765d-4e59-9e7f-c804768fab61'

if (!token) {
  console.error('NETLIFY_TOKEN kerak')
  process.exit(1)
}

async function api(path, method = 'GET', body) {
  const response = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${data.message ?? ''}`)
  return data
}

const site = await api('')
console.log('state:', site.state)
console.log('published_deploy:', site.published_deploy?.id ?? null)
console.log('sso_login:', site.sso_login)
console.log('account_members_only:', site.account_members_only)
console.log('password_set:', Boolean(site.password))
console.log('site_access:', site.site_access ?? site.visibility ?? null)
console.log('ssl_url:', site.ssl_url)

// Kirishni ochiq qilishga urinish
try {
  await api('', 'PATCH', { sso_login: false, account_members_only: false, password: '' })
  console.log('✅ Kirish himoyasi o‘chirildi')
} catch (error) {
  console.log('Himoyani o‘chirishda xato:', error.message)
}
