// Treyderning MT5 grafik ko'rinishi: fon, sham chetlari va tanasi. Skrinshot va ilova grafigi shundan foydalanadi.
// MT5 ranglari telefonning o'zida saqlanadi (server o'qiy olmaydi), shu sabab treyder ilovada bir marta tanlaydi.
const KEYS = ['bg', 'up', 'down', 'upBody', 'downBody']

export function parseChartTheme(value) {
  let data = value
  if (typeof data === 'string') { try { data = JSON.parse(data) } catch { return null } }
  if (!data || typeof data !== 'object') return null
  const theme = {}
  for (const key of KEYS) {
    if (!/^#[0-9a-f]{6}$/i.test(data[key])) return null
    theme[key] = data[key].toLowerCase()
  }
  return theme
}
