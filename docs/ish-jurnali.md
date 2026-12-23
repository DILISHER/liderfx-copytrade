# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

## 2026-12-23 — Statistika sahifasi (push QILINMAGAN)
- Soat bo‘yicha grafik olib tashlandi; simvollar qayta chizildi; ochilish vaqti, kunlik bitim soni, lot statistikasi qo‘shildi.
- Fayllar: `src/components/TradeStats.tsx`, `TradingPages.tsx`, CSS. Build va namunada tekshirildi.
- Keyingi: foydalanuvchi ko‘rib ruxsat bersa push + deploy.

## 2026-12-23 — Treyder sahifasi (TraderPage.tsx), balans, menyu (push QILINMAGAN)
- DNA savollari va "sizga moslik" foizi butunlay olib tashlandi (radar qoldi).
- What-if olib tashlandi; haqiqiy treyder kartasi ham "ROI 30k" va "Risk" ko'rsatadi (risk: pasayish <8% past, <20% o'rtacha).
- Menyu hisob holatida treyder hisobi ko'rinadi; Portfelda katta raqam balans; obuna bloki eng pastda; ijtimoiy tarmoqlar yopildi.
- Haqiqiy treyder sahifasi: egri, oylik, g'alaba halqasi, risk, juftliklar, DNA, bitimlar. traderStats yangi maydonlari agent tarix yuborgach (soatlik) chiqadi.
- Build, 63 test, namuna o'tdi. Keyingi qadam: egasi ruxsati → push/main/deploy.

## 2026-12-23 — Kanal, ro'yxatdan o'tish, portfel, treyder kartasi (deploy 1c766a5 live)
- Yopiq kanal: t.me/c/... post havolasi bilan qo'shiladi. Ro'yxatdan o'tish: "To'g'ri" yozuvi olindi, saqlagach Profilga qaytadi.
- Treyderda Portfel kapitaliga hamma hisob kiradi, rol tugmasi yashirin. Treyderlar: haqiqiy treyder ham karta ko'rinishida.
- Build, 63 test, namuna o'tdi. Keyingi qadam: egasi ilovada tekshiradi, kanalga signal sinovi.

## 2026-12-23 — Kanallarga signal uzatish (push, main, deploy: 986c43e live)
- server/channels.mjs (+test), index.mjs, Channels.tsx, Profil → Kanallarim. Treyder bitim ochsa, yoqilgan kanallarga (10 tagacha) juftlik/yo'nalish/kirish/SL/TP ketadi.
- Bot kanalga admin qilinsa o'zi ulanadi; faqat o'zi admin bo'lgan kanal. Build, 62 test, namuna o'tdi; haqiqiy kanalda sinalmagan.
- Keyingi qadam: egasi botni kanalga qayta admin qiladi va demo hisobda bitim ochib sinaydi.

## 2026-12-23 — Biznes reja va AI agent muhokamasi (kod o'zgarmadi)
- Claude Doc: "LiderFX: pul ishlash yo'llari va biznes reja".
- AI agent taklifi: asos AI'siz (lot/risk hisobi, tayyor javoblar, spam filtr), qolgan savollarga Gemini tekin varianti. Egasi hali "boshla" demagan.
- Keyingi qadam: rozilik bo'lsa, AI'siz qismini qilib namunada ko'rsatish.

## 2026-12-22 — Agent yangilandi va tekshirildi
- PC'da bat qayta bosildi: 3 demo hisob ulangan, treyder statistikasi (45 bitim) serverga keldi.
- Treyder hisobi egasi hali "Treyder" sifatida ro'yxatdan o'tmagan, shuning uchun Treyderlar ro'yxatida yo'q.

## 2026-12-22 — Bo'sh marja, ikonkalar, mavzu tugmasi, agent zip
- Bo'sh marja kapital kartasi ichida; Statistika/Broker hisobi/Xavfsizlik markazi ikonkalari; mavzu tugmasi (oy/quyosh) tepa o'ngda.
- Render backend: ADMIN_TELEGRAM_ID o'rnatildi (prop tasdiqlovchi — egasi).
- Agent zip'ga vps/history.py qo'shildi (usiz worker ishga tushmasdi). Push, main va deploy qilindi (40b798b, live). Keyingi qadam: PC'da LiderFX-ornatish.bat qayta bosiladi, agent tekshiriladi.

## 2026-12-22 — Deploy (eb32239); ko'zcha, 21 kun
- eb32239 push + main + Render deploy (frontend va backend live).
- Keyin (push QILINMAGAN): balansni yashirish (Asosiy kapital + menyu Hisob holati), "24 kun"→"21 kun", "Kuzatilayotgan treyderlar" faqat ro'yxatdan o'tgan copy-traderga. Build va brauzerda tekshirildi.

## 2026-12-22 — Prop tasdiqlash ro'yxatdan o'tishda, "Broker hisobi"
- Prop tasdiqlash endi Ro'yxatdan o'tish → "Treyder" ichida (alohida oyna va Profil qatori yo'q).
- Profil: "Broker hisobi" va "To'lov usullari" (hozircha bo'sh oyna). To'lov usuli hali o'ylanmoqda. Push qilinmadi.

## 2026-12-22 — Obuna qulfi (to'lovsiz)
- Pullik treyderda username, ijtimoiy tarmoq va nusxalash obunasiz yopiq (server ham tekshiradi: `server/subscriptions.mjs`; agent `lockedTraderIds`). Namuna profillar ham yopiq. Narx 0 bo'lsa ochiq.
- Telegram Stars rad etildi: o'z to'lov usulimiz treyder bilan hamkorlikda ishlab chiqiladi. Hozir hech kim to'lay olmaydi; tasdiqlangan to'lov `subs.record()` ga ulanadi.
- Push qilinmadi.

## 2026-12-22 — Treyder bo'limlari va reyting balli
- "Ulangan treyderlar" ro'yxatiga faqat "Treyder" bo'lib ro'yxatdan o'tganlar chiqadi; o'z hisoblari Profil → "Mening treyder sahifam".
- Prop tasdiqlash faqat treyder roliga; "majburiy emas, reytingga ta'sir qiladi" ogohlantirishi (`TraderTip.tsx`). Reyting balli `ratingScore` (0–100), ro'yxat tartibi shu bo'yicha.
- Ochiq savol: platformani chetlab o'tishdan himoya (javob kutilmoqda). 59 test. Push qilinmadi.

## 2026-12-22 — Treyder sahifasi, prop tasdiqlash, ogohlantirishlar
- Haqiqiy treyder sahifasi (`RealTrader.tsx`): broker tarixidan risk/uslub (`vps/history.py`, `server/traderStats.mjs`), ijtimoiy tarmoq, tasdiqlangan prop (`propProof.mjs`, botda ✅/❌).
- Deploy uchun: Render backend'ga `ADMIN_TELEGRAM_ID` (tasdiqlovchi), `main` ruxsati, PC agentni yangilash (`vps/` to'liq).
- Ijtimoiy tarmoq faqat treyderga; pastdagi "yuqori xavfli" ogohlantirishlar olib tashlandi. Treyderlar ro'yxatidagi eski profillar namuna ma'lumot.
- 58 test. Tekshirilmadi: haqiqiy MT5 tarixi, Telegramga fayl yuborish. Push qilinmadi.

## 2026-12-22 — Profil: xavfsizlik va sozlamalar
- Profilda bo'limlar: PIN-kod, Xavfsizlik markazi, Face ID, Ulangan qurilmalar, Bildirishnomalar, Til, Tungi/Kunduzgi. `Settings.tsx` o'rniga `SecurityPages.tsx`, `LockScreen.tsx`, `utils/lock.ts`.
- Server: `server/security.mjs` (`user_devices`, `/api/devices`, `/api/pin/*`); sessiyada qurilma id (eski tokenlar bekor, qayta kirish avtomatik).
- Tekshirildi: 56 test, qurilma chiqarish e2e, PIN qulfi. Tekshirilmadi: Face ID (telefon kerak), botdagi PIN kodi.
- Push qilinmadi (server o'zgargan: `main` ruxsati kerak).

## 2026-12-22 — DEMO / REAL yozuvi
- Asosiy (tepa o'ng) va menyu boshida. Fayllar: `ModeBadge.tsx`, `TopBar`, `DrawerMenu`, `server/index.mjs` (`trade_mode`), `vps/agent.mjs`, `vps/mt5_worker.py`.
- Aniqlash: MT5 `trade_mode` (agent yangilangach), ungacha server nomidan (Demo/Real). Ulash oynasi hamma hisobni `demo` deb yuboradi.
- Push qilinmadi. Deploy'da server uchun `main` ruxsati va PC agentni yangilash kerak.

## 2026-12-22 — Qo'ng'iroqcha qaytdi, "Ishlayabdi", yangi belgilar
- `NOTIFICATIONS=true`, qo'ng'iroqcha faqat Asosiyda. Tasodifiy to'qima "yangi savdo ochdi" xabarlari olib tashlandi (`App.tsx`).
- "Ishlayapti" → "Ishlayabdi" (foydalanuvchi shunday so'radi). Belgilar: uy, kitob, kalendar, yulduz.
- Foydalanuvchi: main deploy'dan keyin sinab ko'rdi, ishladi. Bu o'zgarishlar push qilinmadi.

## 2026-12-22 — `main` ga chiqarildi (ruxsat bilan) + Postgres xatosi tuzatildi
- `trade_trackers` vaqt/ticket ustunlari INTEGER edi: Supabase'da bitim yozilmagan (0 qator). Server ishga tushganda BIGINT ga o'tkazadi.
- Postgres 16 da eski `main` sxemasidan yangilash sinaldi: chat, lenta, foiz, ro'yxat o'tdi.
- Lentada ism tugmasi qo'shilmadi (foydalanuvchi qarori). `vps/agent.mjs` o'zgarishi (pauzada yopish) PC'da yangilanishi kerak.

## 2026-12-22 — Push + statik sayt deploy (ruxsat bilan)
- `copyfx-dizayn-2` push qilindi; Render statik sayt `c404a34` da live, haqiqiy narx lentasi tekshirildi.
- `main` (backend) deploy QILINMAGAN: chat, foydali lenta, ro'yxatdan o'tishni serverga saqlash shundan keyin ishlaydi (alohida ruxsat kerak).

## 2026-12-22 — Portfel dizayni yangilandi
- `Portfolio.tsx` + `.pf2` stillari: gradient equity kartasi, follower hisoblar taqsimoti, rol rangli hisob kartalari. Funksiyalar o'zgarmadi.
- Tekshirildi: build, 390px. Push qilinmadi.

## 2026-12-22 — Lentada nusxalaganlar paneli
- Har bitim tagida nusxalagan followerlar: ism + foiz (balansga nisbatan, `open_balance`; zarar ham) yoki "ochiq"; profilga o'tish yo'q. G'alaba foizi qo'shilmadi (profilda bor).
- Ochiq savol: ism va foizlar hammaga ko'rinadi — follower roziligi/yashirish tugmasi tavsiya qilindi.
- Tekshirildi: build, 53/53, 390px. Push qilinmadi.

## 2026-12-22 — Chat qoidalari o'zgardi + "Foydali bitimlar" lentasi
- Chat faqat ochiq bitimda; follower faqat o'z va treyder xabarini ko'radi; 15 xabar/daqiqa; yopilgach faqat shaxsiy izoh.
- `server/winsFeed.mjs`, `GET /api/wins`, `WinsFeed.tsx` (Menyu): foydali/TP yopilgan treyder bitimlari, barcha foydalanuvchiga; $ va lot ko'rsatilmaydi.
- Tekshirildi: build, 53/53 test, 390px namuna. Postgres/Telegram sinalmagan. Push qilinmadi (backend `main` deploy kerak).
