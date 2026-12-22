// Ro'yxatdan o'tish ma'lumotini tekshirish: faqat ma'lum maydonlar saqlanadi.
const letters = (v) => (v.match(/\p{L}/gu) ?? []).length
const NAME = /^[\p{L}\s'‘’ʻʼ`-]+$/u
const EMAIL = /^[^\s@]+@[^\s@]+\.\p{L}{2,}$/u
const text = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function validateRegistration(input) {
  const body = input && typeof input === 'object' ? input : {}
  const firstName = text(body.firstName, 60)
  const lastName = text(body.lastName, 60)
  const email = text(body.email, 120)
  const age = Number(body.age)
  for (const [value, label] of [[firstName, 'Ism'], [lastName, 'Familiya']]) {
    if (!NAME.test(value) || letters(value) < 3) return { ok: false, error: `${label} kamida 3 ta harf bo‘lsin` }
  }
  if (!Number.isInteger(age) || age < 18 || age > 100) return { ok: false, error: 'Yosh 18 dan 100 gacha bo‘lsin' }
  if (!EMAIL.test(email)) return { ok: false, error: 'Email noto‘g‘ri' }
  // Ijtimoiy tarmoqlar faqat treyder uchun.
  const external = body.role === 'trader' ? body.externalAccounts ?? {} : {}
  return {
    ok: true,
    value: {
      role: body.role === 'trader' ? 'trader' : 'copy_trader',
      firstName, lastName, email, age,
      photoUrl: text(body.photoUrl, 500),
      tradingSince: text(body.tradingSince, 10),
      propCompanies: text(body.propCompanies),
      results: text(body.results),
      risk: text(body.risk, 40),
      signalType: text(body.signalType, 80),
      fee: text(body.fee, 10),
      externalAccounts: { telegram: text(external.telegram, 80), instagram: text(external.instagram, 80), youtube: text(external.youtube, 80) },
    },
  }
}
