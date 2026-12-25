# Saqlangan holat (CopyTrade Mini App)

Bu hujjat loyihaning hozirgi doimiy sozlamalarini saqlaydi. **Hech qanday token/maxfiy kalit bu yerda saqlanmaydi.**

## Ishlaydigan narsalar

- **Mini App doimiy manzili:** https://liderfx-copytrade.netlify.app (HTTPS, public, HTTP 200)
- **Bot:** @LiderFX_bot
- **Render statik sayt (yangi versiyalar shu yerga):** https://liderfx-copytrade.onrender.com (autoDeploy o‘chiq); bot `/start` tugmasi `APP_PUBLIC_URL` orqali shunga ochiladi.
- **Bot menyu tugmasi:** `CopyTrade ni ochish` → https://liderfx-copytrade.netlify.app (web_app rejimi)
- **Bot buyruqlari:** `/start`, `/help`, ... (`scripts/setup-bot.mjs` orqali o'rnatilgan; `/start` ham web_app ochadi)
- **Netlify sayt ID:** `da0d2c81-765d-4e59-9e7f-c804768fab61` (maxfiy emas)
- **Vite server:** `npm run dev` → http://localhost:5173
- **Build:** `npm run build` (`tsc -b && vite build`) — oxirgi sinovda o'tdi
- **Til/mavzu:** O'zbekcha UI, Telegram mavzusi ranglari, brauzer rejimi ham ishlaydi

## Saqlangan fayllar

- `vite.config.ts` — `allowedHosts: true`, `host: true`, `port: 5173`
- `.env.example` — maxfiy emas andoza; `.env` gitignore'da
- `.gitignore` — `node_modules`, `dist`, `.env`, loglar
- `scripts/check-bot.mjs` — botni `getMe` bilan tekshiradi (`BOT_TOKEN` env; token chop etilmaydi)
- `scripts/setup-bot.mjs` — menyu tugmasi + buyruqlar; `npm run setup:bot -- https://...`
- `scripts/verify-bot.mjs` — `getChatMenuButton` + `getMyCommands` tasdiqlaydi (`npm run verify:bot`)
- `scripts/deploy-netlify.mjs` — dist zipni Netlify API ga yuklaydi (`npm run deploy:netlify`, `NETLIFY_TOKEN` env)
- `scripts/netlify-site.mjs` — sayt holati va public kirish (`sso_login=false`) (`npm run netlify:site`)
- `npm run tunnel` — localhost.run vaqtinchalik tunnel (sinov uchun; doimiy Netlify manzili endi asosiy); localtunnel olib tashlandi
- `scripts/notify` uchun `server/notify.mjs` — Bot API xabarnomalar demo serveri
- `README.md`, `docs/saved-state.md`

## Qayta ishga tushirish

```bash
npm install
npm run dev                       # http://localhost:5173
npm run build                     # dist/
npm run check:bot                 # BOT_TOKEN=... (yashirin karta orqali)
npm run verify:bot                # BOT_TOKEN=... 
npm run setup:bot -- https://liderfx-copytrade.netlify.app   # BOT_TOKEN=...
npm run deploy:netlify            # NETLIFY_TOKEN=...
npm run netlify:site -- da0d2c81-765d-4e59-9e7f-c804768fab61   # NETLIFY_TOKEN=...
npm run tunnel                    # vaqtinchalik HTTPS tunnel (localhost.run)
```

## CopyFX dizayn qatlami

- Tokenlar va umumiy stillar: `src/copyfx.css` (`index.css` dan keyin yuklanadi). Qorong'i mavzu standart, urg'u rangi `#3d7bff`.
- Atama izohlari: `src/components/InfoTip.tsx` ichidagi `GLOSSARY` (yangi atama qo'shish uchun shu obyektga yozing).
- Trader profili tablari: Umumiy / DNA / Bitimlar (`TraderDetail.tsx`).
- Ekranlar: Asosiy, Treyderlar, Portfel (ulangan MT5 hisoblar + balans), Profil. Hamyon sahifasi yo'q. Broker ulash: `Tab = 'connect'` (Profil va Asosiydan ochiladi). Menyu: Portfel, Tarix, Tahlil, Sozlamalar.
- Animatsiyalar `prefers-reduced-motion` ni hisobga oladi.

## Maxfiy ma'lumotlar qoidasi

- `BOT_TOKEN`, `NETLIFY_TOKEN`, `SESSION_SECRET` faqat muhit o'zgaruvchisi / yashirin karta orqali beriladi.
- Ular `.env`, `.gitignore`, `dist`, `README`, `docs`, `scripts`, chat tarixiga yozilmaydi.
- Agar token chatga tushib qolgan bo'lsa, darhol aylantiring (BotFather / Netlify tokens ro'yxatidan revoke).

## Oldingi sinov tajribasi (xulosa)

Pinggy (`pinggy-free.link`) va `loca.lt` Telegram tomonidan bloklanadi; Serveo va ngrok ogohlantirish sahifasi chiqaradi; localtunnel/localhost.run bepul bo'lib sekin/rotatsion. Vaqtinchalik sinov uchun Cloudflare quick tunnel ishladi; doimiy variant sifatida Netlify tanlangan.

## Backend (hozirgi holat)

- `server/index.mjs`, `docs/backend.md`
- `@telegram-apps/init-data-node` orqali Telegram `initData` tekshiruvi (`initDataUnsafe` ishonchsiz)
- `node:sqlite` DB + `DATABASE_URL` `pg` Postgres; Supabase Free `docs/supabase-free.md`; `users`, `app_state`
- API: `/api/health`, `/api/auth/telegram`, `/api/me`, `/api/state/:key`, `/api/notify`
- `SESSION_SECRET` + `BOT_TOKEN` faqat env; server-issued HMAC session
- Frontend `initData` + `loginWithTelegram` + `/api/state` sync; `localStorage` zaxira; `VITE_API_BASE` bo'lmasa demo
- Real Telegram `initData` sinovlandi; `npm run verify:initdata`
- `npm run server`, `npm run test:backend`, `npm run verify:initdata`; real pul/birja order API hali yo'q
- Bepul hosting tayyorlanmoqda: `render.yaml`, `docs/free-backend-hosting.md`; Render Free alohida, Netlify frontend tegilmaydi

- `vps/`, `windows/` yoki agent fayllari o‘zgarsa, push’dan oldin `node scripts/build-windows-bundle.mjs` yurgizib `downloads/` ni ham commit qiling (server zipni repodan beradi).
- PC’da agent `%LOCALAPPDATA%\LiderFX\app` dan ishlaydi; terminallar `D:\LiderFX\terminals` da (`D:\LiderFX\app` eski nusxa).
- Nusxa exe fayllari `D:\LiderFX\mt5-base` dan hardlink; broker qidiruvi `D:\LiderFX\broker-finder` da.
