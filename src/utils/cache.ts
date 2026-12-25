// Oxirgi olingan ma'lumot: ekran darhol shu bilan ochiladi, keyin serverdan yangilanadi.
// Har bir Telegram foydalanuvchisi uchun alohida saqlanadi.
const PREFIX = 'ct_cache_v1:'
const MAX_AGE = 24 * 60 * 60 * 1000
const memory = new Map<string, unknown>()
const owner = () => String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id ?? '')

export function remember(name: string, value: unknown, persisted: unknown = value) {
  const id = owner()
  if (!id) return
  memory.set(`${id}:${name}`, value)
  try { localStorage.setItem(`${PREFIX}${id}:${name}`, JSON.stringify({ at: Date.now(), value: persisted })) } catch { /* joy yo'q bo'lsa, xotirada qoladi */ }
}

export function recall<T>(name: string): T | undefined {
  const id = owner()
  if (!id) return undefined
  const key = `${id}:${name}`
  if (memory.has(key)) return memory.get(key) as T
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as { at: number; value: T } | null
    return saved && Date.now() - saved.at < MAX_AGE ? saved.value : undefined
  } catch {
    return undefined
  }
}

export function forgetCache() {
  memory.clear()
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key)
  } catch { /* ignore */ }
}
