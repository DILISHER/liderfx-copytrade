# Backend — CopyTrade Mini App

`server/index.mjs` — Node 22+, yangi npm dependency faqat `@telegram-apps/init-data-node`. Real pul/birja API ishlatilmaydi; `VITE_API_BASE` bo'lmasa localStorage bilan ishlaydi.

## Ishga tushirish

```bash
BOT_TOKEN=... SESSION_SECRET=kamida_32_tasodifiy_belgi \
DATABASE_PATH=server/data/copytrade.sqlite \
CORS_ORIGIN=https://liderfx-copytrade.netlify.app,http://localhost:5173 \
PORT=8787 npm run server
```

`SESSION_SECRET` va `BOT_TOKEN` faqat muhit o'zgaruvchisi; loyihaga, chatga yozilmaydi.

## API

- `GET /api/health` → `{ok:true}`
- `POST /api/auth/telegram` body `{initData}` → server `@telegram-apps/init-data-node` `isValid()` bilan **BOT_TOKEN** orqali `hash`, `auth_date`, `user` ni tekshiradi; `initDataUnsafe` ishonchsiz. Javob: `{ok,session,user}`. `SESSION_SECRET` bilan HMAC imzolangan session token (TTL `SESSION_TTL_SECONDS`, default 7 kun).
- `GET /api/me` `Authorization: Bearer <session>`
- `GET /api/state/:key` `Authorization: Bearer <session>`
- `PUT /api/state/:key` `Authorization: Bearer <session>` body `{value}` — faqat `ct_copies_v1`, `ct_balance_v1`, `ct_joins_v1`, `ct_notifs_v1`, `ct_settings_v1`
- `POST /api/notify` `Authorization: Bearer <session>` body `{text}` — Bot API `sendMessage`, `chat_id` = tekshirilgan Telegram user id
- `GET /api/market` → read-only supported exchanges
- `GET /api/market/:exchange/:symbol` → Binance/Bybit/OKX public 24h ticker + **Forex** read-only. Binance/Bybit/OKX normalized `{price,changePct24h,volume24h}`; Forex `frankfurter.app` (bank rate + oxirgi kun `changePct24h`, `volume24h=null`) va `XAU` uchun `open.er-api.com` current (`changePct24h=0`). Pullik kalit va **order yo'q**; upstream `502`. Session shart emas.

## DB

Node `node:sqlite` `DatabaseSync`; `DATABASE_URL` bo'lsa `pg` Postgres. `users`, `app_state`. Supabase Free `docs/supabase-free.md`; `server/migrations/001_persistent_state.sql`. `server/data/` gitignore'da.

## Frontend

`src/hooks/useTelegram.ts` endi `initData` (raw `Telegram.WebApp.initData`) qaytaradi. `src/backend.ts` `loginWithTelegram`, `backendGetState`, `backendPutState`. `App` `VITE_API_BASE` bo'lsa `loginWithTelegram(initData)` + `/api/state` sync; `localStorage` zaxira. `VITE_API_BASE` bo'lmasa demo. Real pul/birja **order** endpointlari hali yo'q; faqat read-only marketdata.

## Test

```bash
npm run test:backend
```

Synthetic `sign()` bilan yaratilgan initData valid, tampered va wrong-token holatlari sinovdan o'tadi. Real Telegram Mini App dan kelgan `initData` `scripts/verify-telegram-initdata.mjs` bilan tekshirildi (`✅ Real initData tekshiruvi o‘tdi`, `initData` uzunligi 616). Hammasini `npm run verify:initdata`.

## Eski demo server

`server/notify.mjs` (`npm run server:notify`, `POST /notify {chatId,text}`) saqlangan. Production uchun `server/index.mjs` ishlatiladi.
