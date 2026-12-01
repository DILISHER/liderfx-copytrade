# CopyTrade Mini App

Telegram Mini App uchun copy-trading marketplace demo versiyasi.

## Xususiyatlar

- **Marketplace**: kripto (Binance, Bybit, OKX) va **Forex** treyderlari; qidiruv, bozor/xavf filtrlari, saralash
- **Treyder profili**: daromad egrisi, statistikalar, ochiq pozitsiyalar, savdo tarixi
- **Kopiyalash**: demo balansdan summa ajratish, real vaqtda PnL simulyatsiyasi
- **Portfel**: faol kopiyalar, umumiy balans, to'ldirish va to'xtatish
- **Leaderboard**: eng yaxshi treyderlar reytingi
- **Telegram xabarnomalari**: savdo/kopiya/xavf hamda kunlik hisobot sozlamalari, o'qilmaganlar hisobi
- **AI Risk Guardian**: yo'qotish chegarasiga (5/10/15/20%) yetganda kopiyani avtomatik to'xtatish va xabar yuborish
- **What-if backtest**: kopiyalashdan oldin 7/30/90 kunlik simulyatsiya natijasini ko'rish
- **Trader DNA**: treyder uslubining radar-diagrammasi (barqarorlik, xavf, faollik, daromad, kenglik)
- **Portfolio basket**: bir nechta treyderni og'irliklar bo'yicha avtomatik taqsimlab kopiyalash
- **Squad kopiya**: do'stlar bilan pul birlashtirib, bitta treyderni guruh bo'lib kopiyalash
- **Telegram integratsiyasi**: mavzu ranglari, foydalanuvchi ma'lumotlari, haptic feedback
- **Rejim**: faqat demo/simulyatsiya — haqiqiy pul yoki birja API ishlatilmaydi

## Ishga tushirish

```bash
npm install
npm run dev
```

Brauzerda `http://localhost:5173` ni oching. Telegram tashqarisida ham ishlaydi (brauzer rejimi).

Production build:

```bash
npm run build
```

## Telegramda sinash

Telegram Mini App faqat **HTTPS** manzil talab qiladi. **Muhim:** Telegram ba'zi bepul tunnel domenlarini (`pinggy-free.link`, `loca.lt`) bloklaydi, Serveo va ngrok esa ogohlantirish sahifasi chiqaradi. Eng toza variant — Cloudflare tunnel (`trycloudflare.com`):

```bash
# 1-terminal: Vite server
npm run dev

# 2-terminal: HTTPS tunnel
cloudflared tunnel --url http://localhost:5173 --no-autoupdate
```

Tunnel chiqaradigan `https://xxxx.trycloudflare.com` manzilini oling. `vite.config.ts` dagi `allowedHosts: true` tunel domeniga ruxsat beradi.

> Bu muhitda `cloudflared` ni GitHub releases dan to'g'ridan sekin yuklanadi. Tez zaxira manba:
> `curl -fL -o cloudflared https://ghfast.top/https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64 && chmod +x cloudflared`

Botni tayyorlash:

1. [@BotFather](https://t.me/BotFather) → `/newbot` → nom va username → token oling
2. `/mybots` → botni tanlang → **Edit Mini App** → **edit mini app url** → `https://` bilan to'liq havolani yuboring (masalan `https://xxxx.trycloudflare.com`)
3. Menyu tugmasi va buyruqlarni avtomatik o'rnating:

```bash
BOT_TOKEN=bot_tokeningiz node scripts/setup-bot.mjs https://xxxx.trycloudflare.com
# tasdiqlash uchun:
BOT_TOKEN=bot_tokeningiz node scripts/verify-bot.mjs
```

4. Botga boring → menyudagi **"CopyTrade ni ochish"** tugmasi yoki `/start`

> **Eslatma**: bepul Cloudflare havolasi vaqtinchalik. Doimiy manzil uchun pastdagi Netlify deployini ishlating. Demo rejimida hech qanday API kaliti kerak emas.

## Doimiy deploy (Netlify)

```bash
npm run build
cd dist && zip -r /tmp/opencode/copytrade-site.zip . && cd ..
# Netlify → User settings → Applications → Personal access tokens
NETLIFY_TOKEN=token node scripts/deploy-netlify.mjs /tmp/opencode/copytrade-site.zip
# Saytning SSO/kirish himoyasini o'chirish + ko'rish:
NETLIFY_TOKEN=token node scripts/netlify-site.mjs <site_id>
```

Keyin botni bir marta doimiy manzilga ulang: `BOT_TOKEN=token node scripts/setup-bot.mjs https://saytingiz.netlify.app`.

## Loyihaning tuzilishi

```
src/
  App.tsx              # asosiy holat va navigatsiya
  types.ts             # TypeScript tiplari
  data/mockData.ts     # demo treyderlar va ularning ma'lumotlari
  hooks/useTelegram.ts # Telegram Web App integratsiyasi
  utils/format.ts      # raqamlarni formatlash
  components/          # ekranlar va UI komponentlar
```

## Backend (hozirgi holat)

`server/index.mjs` — Node 22+, `@telegram-apps/init-data-node`, `node:sqlite`. Real pul/birja order API hali yo'q. Tafsilot: `docs/backend.md`.

```bash
BOT_TOKEN=... SESSION_SECRET=kamida_32_tasodifiy_belgi npm run server
npm run test:backend
```

`SESSION_SECRET` va `BOT_TOKEN` faqat env. `VITE_API_BASE=http://localhost:8787` bilan `initData` tekshiruvi + `/api/state` sync; aks holda demo `localStorage`. `localStorage` zaxira.

## Keyingi bosqich (haqiqiy savdo uchun)

Haqiqiy pul bilan ishlash uchun quyidagilar qo'shilishi shart:

- Birja API integratsiyasi (Binance/Bybit/OKX) va Forex brokerlari (MT5 va boshqalar) — faqat o'qish huquqi bilan boshlash
- API kalitlari uchun xavfsiz saqlash (hech qachon frontendda saqlanmaydi)
- Real order/risk endpointlari; hozirgi `app_state` demo holat saqlash
- To'lov tizimi, komissiya hisobi, risk boshqaruvi
- Qonuniy talablar va foydalanuvchi roziligi (risk haqida ogohlantirish)

## Telegram bot orqali haqiqiy xabarnomalar (ixtiyoriy)

`server/notify.mjs` — Bot API orqali xabar yuboradigan oddiy demo server:

```bash
BOT_TOKEN=bot_tokeningiz node server/notify.mjs
# POST http://localhost:8787/notify  { "chatId": 123456789, "text": "Savdo ochildi" }
```

Frontend bu serverga so'rov yuborishi uchun `chatId` va sozlamalar ulanishini qo'shish kerak. **Production da** `initData` ni tekshirish, tokenni faqat serverda saqlash va CORS ni cheklash shart.

Hozirgi versiya **faqat ta'lim va demo maqsadlari** uchun.
