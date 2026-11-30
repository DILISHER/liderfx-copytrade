// GitHub API orqali yangi private repo yaratadi va clone_url chiqaradi.
// GIT_TOKEN env; token chop etilmaydi. Mavjud `lider` repo'ga tegmaydi.
const token = process.env.GIT_TOKEN
const name = process.argv[2] || 'liderfx-copytrade'

if (!token) {
  console.error('GIT_TOKEN kerak')
  process.exit(1)
}

const response = await fetch('https://api.github.com/user/repos', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    name,
    private: true,
    auto_init: false,
    has_issues: true,
    has_projects: false,
    has_wiki: false,
  }),
  signal: AbortSignal.timeout(30000),
})

const data = await response.json().catch(() => ({}))
if (!response.ok) {
  console.error(`GitHub repo yaratishda xato: ${response.status} ${data.message ?? ''}`)
  process.exit(1)
}

// Faqat non-secret clone URL. Token remote'ga qo'shilmaydi.
process.stdout.write(data.clone_url)
