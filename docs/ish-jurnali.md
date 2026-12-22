# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

## 2026-12-22 — Chat qoidalari o'zgardi + "Foydali bitimlar" lentasi
- Chat faqat ochiq bitimda; follower faqat o'z va treyder xabarini ko'radi; 15 xabar/daqiqa; yopilgach faqat shaxsiy izoh.
- `server/winsFeed.mjs`, `GET /api/wins`, `WinsFeed.tsx` (Menyu): foydali/TP yopilgan treyder bitimlari, barcha foydalanuvchiga; $ va lot ko'rsatilmaydi.
- Tekshirildi: build, 53/53 test, 390px namuna. Postgres/Telegram sinalmagan. Push qilinmadi (backend `main` deploy kerak).

## 2026-12-22 — Jurnal izohi → bitim chati (treyder + followerlar)
- `server/tradeChat.mjs` (+test), `trade_comments` jadvali, `trade_trackers.source_ticket`; `TradeChat.tsx` (TradeCard ichida, 5 s yangilanadi). Eski shaxsiy izohlar ochilmaydi, faqat egasiga ko'rinadi.
- CORS'ga PATCH, DELETE qo'shildi (onrender saytidan sozlamalar/o'chirish so'rovlari o'tmasdi).
- Tekshirildi: build, 52/52 test, haqiqiy server + sqlite bilan yozish/o'qish/ruxsat. Postgres'da sinalmagan. Eski yopilgan nusxa bitimlarda chat bo'lmaydi.
- Push qilinmadi. Chat ishlashi uchun backend (`main`) deploy kerak.

## 2026-12-22 — Treyder profili: yo'nalish, ijtimoiy tarmoqlar, DNA moslik
- Ism tagida `yo'nalish · N nusxalovchi`; `TraderSocials.tsx` (bosilsa ochiladi); `DnaMatch.tsx` + `utils/dna.ts` (6 o'q, follower 6 savolga javob beradi, faqat localStorage).
- Haqiqiy treyderlarda `socials`, `avgHoldHours`, `slPct` hali yo'q: "qo'shilmagan" / "tarix yetarli emas" chiqadi. Keyingi qadam: username'larni olish, ko'rsatkichlarni server tarixidan hisoblash.
- Namuna sahifasi: `/home/claude/shots/preview_sample.py` (to'qima "Aziz Karimov", repo o'zgarmaydi). Build va 390px tekshirildi. Push qilinmadi.

## 2026-12-22 — Jonli kotirovka lentasi haqiqiy bozor narxiga o'tdi
- `src/quotes.ts` (yangi): valyuta/metall biquote.io (kalitsiz; egasi va shartlari noma'lum), oltin/kumush zaxirasi gold-api.com, kripto Binance. 5 soniyada yangilanadi.
- `QuoteTicker.tsx` rasmdagidek: `EUR/USD 1.0699 ▲`; Dashboard'dagi eski `live` prop olib tashlandi.
- Tekshirildi: build, 390px; 4 manba onrender.com originidan javob berdi. Namuna sahifasida narxlar soxta.
- Tekshirilmadi: Telegram ichida. Push/deploy qilinmadi (ruxsat kutilmoqda).

## 2026-12-22 — Asosiy: kapital kartasi, grafik, lenta, animatsiyalar (push qilinmagan)
- `CapitalCard.tsx` (1/7/24/30 kun, 6 oy, 1 yil), `QuoteTicker.tsx`, `useCountUp.ts`; CSS animatsiyalar.
- Lenta: ochiq pozitsiya narxi MT5 dan; juftliklar `/api/market` (kunlik kurs), oltin joriy.
- Grafik yopilgan bitimlardan (maks. 500), kiritish/yechish hisobga olinmaydi. Preview'da sanalar namunaviy yoyilgan.

## 2026-12-22 — ro'yxat serverga, 3 harf, KYC/2FA olindi (push qilinmagan)
- `server/registration.mjs` + test; `ct_registration_v1` kaliti (`server/index.mjs`). Ishlashi uchun `main` (backend) deploy kerak.
- Supabase bazasi ishlayapti (4 user). Server rad etsa, ilova "faqat qurilmada saqlandi" deydi.
- Keyin kerak: maxfiylik roziligi va ma'lumotni o'chirish; admin ro'yxatni ko'radigan joy yo'q.

## 2026-12-22 — sozlamalar, ro'yxatdan o'tish, yordam (push qilinmagan)
- `Settings.tsx`: faqat mavzu, til, xavfsizlik, taklif havolasi (panellar).
- `Registration.tsx`: broker ulash va MT5/Prop/Broker maydonlari olindi; ism/familiya (≥4 harf), yosh (18–100), email tekshiruvi; saqlanganda yashil tugma.
- Bildirishnomalar yashirildi (`NOTIFICATIONS=false`); yordam bot havolasi menyudagi Yordamda (`HelpPage.tsx`).
- Ochiq: KYC/2FA tugmalari soxta (hech narsa tekshirmaydi) — qaror kutilmoqda.

## 2026-12-22 — Asosiydan MT5 qatori olindi, basket/squad yashirildi (push qilinmagan)
- `Dashboard.tsx`: MT5 qatori yo'q; broker ulash Profil orqali.
- Basket/squad: `src/features.ts` da `BASKET_SQUAD=false`, kod saqlangan. Qonun-qoidaga moslab keyin yoqiladi.
- Build o'tdi; Asosiy va Treyderlar skrinshotda tekshirildi.

## 2026-12-22 — pauza qoidasi, platforma/prop tadqiqoti (push qilinmagan)
- Pauzada treyder yopsa follower nusxasi ham yopiladi (37/37, 48/48). Kichik lot o'zgarishsiz.
- `docs/copy-platformalar-va-prop.md`: squad qo'shimchalari, prop qoidalari, O'zbekiston.
- Taklif (qaror kutilmoqda): prop hisobni birovdan nusxalashga bloklash; cent contract size noma'lum.

## 2026-12-22 — menyu, qo'llanma, basket, demo sinov (push qilinmagan)
- Menyuga Risk menejment va Qo'llanma; Basket ulushi (followWeights: server, agent, CopySettings).
- Agent xatolari tuzatildi: ikki treyder aylanasi, sekin brokerda dublikat, tayyor bo'lmagan treyder.
- Demo: `scripts/sim/run.mjs` 37/37; hisobot `docs/demo-sinov.md`, qoidalar `docs/basket-squad.md`. `test:backend` 48/48.
- Sinalmagan: haqiqiy MT5/broker, Telegram, Postgres. Agent o'zgarishi PCga yetishi uchun yangilash kerak.
- Kutilmoqda: ruxsat (push/deploy); pauza, kichik balans, cent lot, squad bo'yicha qaror.

## 2026-12-22 — Asosiydan umumiy kapital olindi, Risk menejment paneli (preview, deploy qilinmagan)

- Bot `/start` tugmasi: backend env `APP_PUBLIC_URL` = https://liderfx-copytrade.onrender.com (deploy `live`).
- Asosiy: "Umumiy kapital" bloki olib tashlandi (`Dashboard.tsx`, `useCountUp` o'chirildi). Portfelda qoladi.
- Portfel, follower hisobida "Nusxa hajmi va risk" tagida yangi `RiskGuide.tsx`: 3 yondashuv + lot kalkulyatori (kurs qo'lda kiritiladi).
- Qo'shildi: $2 SL / $10 TP usuli (0.01 lot) va juftliklar pip qiymati jadvali.
- Qayta ishlandi: 4 usul kartalari, 10 bitimlik sinov, narx bo'yicha kalkulyator (`PriceCalc.tsx`), nusxa rejimlari tushuntirishi va maslahatlar (`CopyHelp.tsx`). Pip jadvali olib tashlandi.
- Tuzatildi: qo'llanma va risk panellari hisob kartasidan Portfelga ko'chirildi (hisob o'chsa ham qoladi).
- Sinov jadvalida har usulning bitim riski ($ va %) ko'rsatiladi; 2$/10$ kam chiqishi xato emas (1000$ da 0.2% risk).
- 4-usul qayta ishlandi: "Oltin 2 / 10" — narx masofasi (entry 3000, SL 2998, TP 3010), pul lotga qarab; lot jadvali va kalkulyatorda bir bosishda to'ldirish.
- Oltin kalkulyatori olib tashlandi; 4-usul "2 / 10" endi boshqalar kabi foizli: 1% risk, 1:5.
- 4 usul olib tashlandi: endi 1:1 … 1:10 nisbat tanlanadi, risk % qo'lda, jadvalda kerakli g'alaba foizi.
- Foydalanuvchi so'rovi: avvalgi panel qaytarildi, faqat yuqoridagi 1:1…1:10 tugmalari olib tashlandi (nisbat jadval qatoridan tanlanadi).
- Risk % maydoni o'rniga LotCalc.tsx (balans, leverage, lot → eng ko'p lot, garov, pip); sinov va avto lot risk 1% da qotirildi.
- LotCalc'dan juftlik va narx olib tashlandi: 1 lot = $100 000 taxmini (oltinga yaramaydi, panelda yozilgan).
- Tekshirildi: build, mock API bilan brauzerda. Keyingi: foydalanuvchi ko'rib ruxsat bersa push va Render'da qayta deploy (autoDeploy o'chiq).

---

## 2026-12-22 — Frontend Render'ga joylandi (Netlify krediti tugagan)

- Netlify jamoasi "operational credits" rejimida: production deploy to'xtatilgan. Shu sabab frontend Render'ga (hisob: sherxan) joylandi.
- Yangi statik sayt `liderfx-copytrade` (Render, bepul), manzil: https://liderfx-copytrade.onrender.com. Branch `copyfx-dizayn-2` (commit `fdc2e20`), `npm install && npm run build`, publish `dist`, autoDeploy o'chiq. Env: `VITE_API_BASE` = backend manzili.
- Backend `liderfx-copytrade-backend` Render'da allaqachon bor (`main` branchdan, eski kod).
- Backend `CORS_ORIGIN` ga yangi manzil qo'shildi (Netlify va localhost ham qoldi), backend qayta deploy qilindi, /api/health ok.
- Qilinmadi: BotFather'da Mini App manzilini almashtirish; `main`ga merge.

---

## 2026-12-21 — Portfel/Jurnal/Statistika dizayni, token olib tashlandi (`copyfx-dizayn-2`)

- Portfel: hisob kartasi (balans/equity/P&L, rol tugmasi, ochiq pozitsiyalar, SAVE tasdig'i, pauza switch, yig'iladigan "Nusxa hajmi va risk").
- Pozitsiyalar va tarix, Jurnal, Statistika qayta yozildi (`TradingPages.tsx`, yangi `TradeCard.tsx`, `utils/tradeNotes.ts`). Jurnalda har ochiq/yopiq bitimga izoh (treyder va follower hisobi alohida); izoh qurilmada, `ct_trade_notes_v1` kaliti serverda ruxsat etildi (`server/index.mjs`, qayta ishga tushirish kerak).
- Broker ulash ekranidan "Kompyuter agenti (token)" bo'limi olib tashlandi (backend token API'lari o'zgarmadi).
- Tekshirildi: `npm run build`, `npm run test:backend` (41 ta), soxta API bilan skrinshotlar. Tekshirilmadi: haqiqiy backend, Telegram ichida ochish.

---
