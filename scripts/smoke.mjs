// Brauzerda smoke-test: barcha ekranlar, asosiy oqimlar va console xatolari.
// Ishga tushirish: node scripts/smoke.mjs  (dev server ishga tushgan bo'lishi kerak)
import { chromium } from 'playwright'
import fs from 'node:fs'

const OUT = '/tmp/opencode/copytrade'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })

const errors = []
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`) })
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })
  console.log(`📸 ${name}.png`)
}

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.getByRole('heading', { name: 'Treyderlar' }).waitFor()
await shot('01-market')

// Basketlar
await page.getByRole('button', { name: 'Basketlar' }).click()
await page.getByText('Prop Traders Mix').waitFor()
await shot('02-baskets')

// Squadlar
await page.getByRole('button', { name: 'Squadlar' }).click()
await page.getByText('Prop Squad').waitFor()
await shot('03-squads')

// Basket kopiyalash oqimi
await page.getByRole('button', { name: 'Basketlar' }).click()
await page.getByRole('button', { name: 'Kopiyalash' }).first().click()
await page.getByText('Summani kiriting').waitFor()
await shot('04-amount-modal')
await page.getByRole('button', { name: 'Basketni kopiyalash' }).click()
await page.getByRole('heading', { name: 'Portfel' }).waitFor()
await shot('05-portfolio')

// Xabarlar
await page.locator('button.nav-item', { hasText: /Xabar/ }).click()
await page.getByRole('heading', { name: 'Xabarnomalar' }).waitFor()
await page.getByRole('button', { name: 'Test' }).click()
await shot('06-notifications')

// Reyting
await page.getByRole('button', { name: 'Reyting' }).click()
await page.getByRole('heading', { name: 'Reyting' }).waitFor()
await shot('07-leaderboard')

// Profil
await page.getByRole('button', { name: 'Profil' }).click()
await page.getByRole('heading', { name: 'Profil' }).waitFor()
await shot('08-profile')

// Treyder detali: DNA + What-if
await page.getByRole('button', { name: 'Treyderlar' }).click()
await page.getByRole('button', { name: /Maxmudov Temur/ }).first().click()
await page.getByText('Trader DNA').waitFor()
await shot('09-trader-detail')

await page.getByRole('button', { name: 'Kopiyalashni boshlash' }).first().click()
await page.getByText('AI Risk Guardian').waitFor()
await shot('10-guardian-modal')

console.log(errors.length ? `\n❌ ${errors.length} xato:\n${errors.join('\n')}` : '\n✅ Console xatolari yo‘q')
await browser.close()
