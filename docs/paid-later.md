# Paid later — not now

Current decision: **hozir pullik server yo'q; real pul/birja order yo'q**. Free smoke tugaganidan keyin siz pullikga ko'chirasiz.

## Bepulda ishlagan
- App + demo `localStorage`; backend sync `/api/state`
- Telegram `initData`, `BOT_TOKEN`, `SESSION_SECRET`
- Read-only Binance mirror, Bybit, OKX, Forex (`frankfurter`, `gold-api`)
- GitHub + Netlify + Render Free

## Hozircha bepulda qoladi, keyin paid
- Render Free `/tmp` SQLite restartda reset. LocalStorage/demo ok; **production real data uchun persistent DB**.
- Render paid persistent disk/Postgres **yoki** Supabase Free `app_state`; `DATABASE_URL`; `sqlite`→`pg` migration.
- Domain + SSL + backups + monitoring.
- **Real pul/order** hali ham yo'q; keyin read-only real API key + risk + legal alohida.

## Switch order when you choose
1. `npm run release-check`
2. Persistent `DATABASE_URL`
3. Render paid / Supabase paid
4. Secrets rotate + `initData` re-verify
5. Order API hali keyin, alohida `risk` + `limits`
