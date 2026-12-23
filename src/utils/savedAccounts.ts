// Eslab qolingan broker hisoblari: faqat login, server va foydalanuvchi qo'ygan nom (parolsiz).
export interface SavedAccount { login: string; server: string; name: string }

const KEY = 'ct_saved_accounts_v1'

export const savedId = (a: { login: string; server: string }) => `${a.login}@${a.server}`

const clean = (value: unknown): SavedAccount[] =>
  Array.isArray(value)
    ? value
        .filter((x): x is SavedAccount => Boolean(x) && typeof x.login === 'string' && typeof x.server === 'string')
        .map((x) => ({ login: x.login, server: x.server, name: typeof x.name === 'string' ? x.name : '' }))
    : []

export function loadSaved(): SavedAccount[] {
  try { return clean(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return [] }
}

export function storeSaved(list: SavedAccount[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* xotira yopiq */ }
}

// Serverdagi ro'yxat asosiy (olib tashlanganlari qaytmaydi); ulangan hisoblar doim qo'shiladi.
export function mergeSaved(local: SavedAccount[], remote: unknown, accounts: { login: string; server: string }[]): SavedAccount[] {
  const list = Array.isArray(remote) ? clean(remote) : [...local]
  for (const account of accounts) {
    if (!list.some((item) => savedId(item) === savedId(account))) list.push({ login: account.login, server: account.server, name: '' })
  }
  return list
}
