# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

## 2026-12-23 — Asosiy: treyder kartasi va ochiq bitimlar (push QILINMAGAN)
- Avvalgi push (9feea8e) Render sayt va backendda live.
- Qilindi: Asosiyda nusxalanayotgan treyder kartasi (RealCard), ostida ochiq bitim qatorlari («Follower», bosilsa grafik). Eski Equity qatori va mini-grafik olib tashlandi.
- Fayllar: Dashboard.tsx, RealTrader.tsx, copyfx.css. Tekshirildi: build, backend 64, preview 390/340px (namuna ma’lumot). Ruxsat kutilmoqda.

## 2026-12-23 — Push + deploy (ruxsat bilan, branch + main)
- Shu kungi portfel/lot/risk o‘zgarishlari push qilindi. Oldin bazada tekshirildi: ochiq bitim yo‘q.
- Treyder tanlamagan nusxalovchilar endi nusxalamaydi — Treyderlar bo‘limida tanlash kerak.

## 2026-12-23 — Risk menejment maydonlari (A variant) kattaroq
- Foydalanuvchi A variantni tanladi. Panelchalar biroz kattalashdi; tor ekranda «Narx» 2 ustun. Build o‘tdi, preview 390/340px. Push qilinmadi.

## 2026-12-23 — Holat yorliqlari oq yozuvda
- «Ishlayabdi/Ishlamayabdi»: oq yozuv, to‘q yashil/qizil fon (copyfx.css). Build o‘tdi, preview ko‘rildi. Push qilinmadi.

## 2026-12-23 — Kichik holat yorliqlari, ixcham «Risk menejment»
- Qilindi: «Ishlayabdi/Ishlamayabdi» kichraytirildi, nuqta olib tashlandi; Risk menejment Lot/Sinov/Narx bo‘limlariga ajratildi, maydonlar kichik panelcha, izohlar «Izoh» ostida, nisbat jadvali o‘rniga tugmalar.
- Fayllar: RiskGuide, LotCalc, PriceCalc, RgNote (yangi), copyfx.css.
- Tekshirildi: build, backend 64, preview 390/340px. Maydon ko‘rinishi B/C taklif qilindi. Push qilinmadi.

## 2026-12-23 — Lot paneli C varianti, «O‘suvchi lot», «Ishlamayabdi»
- Qilindi: lot paneli bitta yopiq qator (matn o‘rtada), bosilsa ochiladi; «Avto lot» → «O‘suvchi lot» + qanday ishlashi haqida izoh; «Faol emas» → qizil «Ishlamayabdi».
- Fayllar: CopySettings, Portfolio, CopyHelp, GuidePage, copyfx.css.
- Tekshirildi: build, backend 64, smoke mt5 31, agent 11, preview 390/340px. Push qilinmadi, ruxsat kutilmoqda.

## 2026-12-23 — Avto lot (pog‘onali), yorliqlar, lot paneli variantlari
- Qilindi: `lotMode: 'step'` (har N $ ga 0.01, standart 500); server agentga tayyor fix lot yuboradi (PC agentni yangilash shart emas). Portfelda Fix lot / Avto lot; «Nusxalanayotgan hisob» kichik oq; «Faol» → yashil «Ishlayabdi».
- Fayllar: server/{index,mt5-accounts}.mjs, CopySettings, Portfolio, CopyHelp, GuidePage, copyfx.css, testlar.
- Tekshirildi: build, backend 64, smoke mt5 31, agent 11, preview 390/340px. Haqiqiy server/agentda sinalmagan.
- Lot paneli uchun A/B/C ko‘rinish taklif qilindi, tanlov kutilmoqda. Push qilinmadi.

## 2026-12-23 — Faqat fix lot, yorliqlar ustma-ust (push qilinmagan, ruxsat kutmoqda)
- Lot: bitta qator (− 0.01 +), proporsional va foiz olib tashlandi; serverda eski sozlamalar 0.01 lot deb olinadi (baza o‘zgarmaydi). «Faol» izohi va kompyuter eslatmasi olib tashlandi.
- `server/index.mjs`, `Portfolio`, `CopySettings`, `CopyHelp`, `GuidePage`. Build, 63/63, smoke o‘tdi; haqiqiy serverda sinalmagan.
- Keyingi: foydalanuvchi balans formulasini tanlaydi (pog‘onali lot taklif qilindi).

## 2026-12-23 — Ixcham nusxalash kartasi (push qilinmagan, ruxsat kutmoqda)
- Yorliqlar: «Nusxalanayotgan hisob», Faol/Faolmas (qizil), bosilsa izoh. Agent 2 daqiqa jim bo‘lsa ham Faolmas. Lot sozlamasi ixcham qator, savatcha yonida.
- `Portfolio`, `CopySettings`, `copyfx.css`. Build, test 63/63, namuna ko‘rinishda tekshirildi; haqiqiy serverda sinalmagan.

## 2026-12-23 — Nusxalash paneli, tanlanmagan hisob (push qilinmagan, ruxsat kutmoqda)
- Balans paneli olib tashlandi; nusxalovchi kartasi: treyder nomi, «X dan nusxalayapsiz», o‘z hisobi, kichik on/off, «Lot va riskni sozlash». Treyder kartasi o‘zgarmadi.
- Treyder tanlanmagan hisob hech kimni nusxalamaydi (o‘z treyderini ham). O‘z treyderi Treyderlar ro‘yxatida ko‘rinadi va tanlash tugmasi bor.
- DIQQAT: push’dan keyin tanlanmagan nusxalovchilar to‘xtaydi, ochiq nusxalar avtomatik yopilmaydi — bitim yo‘q paytda push qilib, treyderni tanlash kerak. Build, 63/63, smoke 30/30; haqiqiy serverda sinalmagan.

## 2026-12-23 — Portfel kartalari va treyder tanlash (push qilinmagan, ruxsat kutmoqda)
- Jami balans o‘rniga kichik panel faqat o‘z hisobiga nusxalaganda; kartada nom, rol, on/off; o‘chirish — savatcha; lot paneli ostida izoh.
- Treyder faqat Treyderlar bo‘limida tanlanadi va o‘zgarmaydi (server 409). Tanlamagan nusxalovchi endi faqat o‘z treyderidan nusxalaydi (avval hammasidan). PC agent yangilash shart emas.
- `Portfolio`, `CopySettings`, `Subscribe`, `GuidePage`, `server/index.mjs`, smoke test. Build, 63/63, smoke 30/30, namuna tekshirildi; haqiqiy serverda sinalmagan.

## 2026-12-23 — Parol eslab qolinadi, rol almashtirilmaydi (push qilinmagan, ruxsat kutmoqda)
- Parol serverda shifrlangan (`mt5_saved_secrets` jadvali), telefonga qaytmaydi; «×» o‘chiradi. Portfelda rol tugmasi olib tashlandi; ulangan hisobning roli serverda ham o‘zgarmaydi.
- `server/index.mjs`, `backend.ts`, `Mt5AccountLink`, `Portfolio`, `HelpPage`, smoke test. Build, test 63/63, smoke:mt5:accounts 24/24, namuna tekshirildi; haqiqiy Supabase’da sinalmagan.

## 2026-12-23 — Broker ulash ekrani (push qilinmagan, ruxsat kutmoqda)
- Izoh Menyu → Yordam ga ko‘chdi; rol tartibi Treyder/Nusxalovchi; maydonlar server→login→parol; saqlangan hisoblar paneli (nom berish, parolsiz); ulangach Portfelga o‘tadi.
- `Mt5AccountLink`, `HelpPage`, `utils/savedAccounts.ts`, `server/index.mjs` (yangi state kaliti). Build + test 63/63, namuna ko‘rinishda tekshirildi; haqiqiy serverda sinalmagan.

## 2026-12-23 — Push (branch + main), PC yangilandi
- 5e49806 jonli (Render), PC agent yangilandi, 4 hisob tasdiqlandi. 500148410 ilovadan o‘chirilgan; “server topilmayapti” xabari logda chiqdi, “rad etdi” yo‘li PC da sinalmagan.
- Yangilash 1-urinishda “app papkasi band” (eski oyna/jarayon) deb yiqildi, 2-sida o‘tdi. Keyingi: o‘rnatgich qolgan python/cmd jarayonlarini ham yopsin.

## 2026-12-23 — Broker rad etsa parol oynasi qayta ochilmaydi (push qilinmagan)
- ForexClub demo 500148410: server topildi, broker “Invalid account” qaytardi. `vps/agent.mjs`: rad etilsa nusxa yopiladi, 1 soat yoki ilovada qayta ulangunicha ochilmaydi; server topilmasa aniq xabar. Test 63/63, soxta MT5 sinovi o‘tdi. Push/main ruxsat kutmoqda.
- Visual Studio 2026 Installer orqali o‘chirildi.

## 2026-12-23 — XM ulandi; C tozalash fayli tayyor
- 4 hisobning hammasi ishlayapti (XM tasdiqlandi). D:\LiderFX\C-tozalash.bat qo‘yildi (eski nusxalar, MetaQuotes ML, puccinialin, hiberfil; Codex so‘rab). Foydalanuvchi hali ishga tushirmagan; natija: tozalash-natija.txt.

## 2026-12-23 — XM hali ulanmayapti; C disk hisoboti olindi
- XM nusxasi /config ni o‘qiydi, tarmoqqa urinmaydi; asosiy MT5 `servers.dat` o‘zgarmagan (XM qo‘shilmagan yoki saqlanmagan). Keyingi: asosiy MT5 da XM Global brokerini qidirib, oynani yopish → `servers.dat` ni XM nusxaga ko‘chirish.
- C hisoboti (D:\LiderFX\C-hisobot.txt): 96/99 GB band; hiberfil 4,7, VS Packages 4,3, MetaQuotes ML 4,2 GB. Hech narsa o‘chirilmadi.

## 2026-12-23 — Push+deploy 5e9cac5, PC yangilandi, C tozalash boshlandi
- Agent PC da yangilandi, nusxalar D:\LiderFX\terminals da; 3 hisob ulandi. XM ulanmadi: /config o‘qildi, lekin tarmoq urinishi yo‘q (ehtimol XM serveri MT5 ro‘yxatida yo‘q).
- Downloads: 9 o‘rnatish fayli Korzinaga (bo‘shatilmaydi, foydalanuvchi talabi). 2 video ko‘chmadi (kesib-qo‘yish ishlamadi).
- Keyingi: foydalanuvchi asosiy MT5 da XM brokerini qidiradi, keyin servers.dat nusxaga ko‘chiriladi; `D:\LiderFX\C-hisobot.bat` (faqat o‘qiydi) natijasini tahlil qilish.

## 2026-12-23 — Nusxalar D diskda (lokal), C diskni tozalash kutilmoqda
- `vps/agent.mjs`: `D:\LiderFX\terminals` mavjud bo‘lsa agent shuni ishlatadi (oldingi ko‘chirish skripti chala ishlagan). Zip yangi; Windows da sinalmagan.
- PC ko‘rildi (faqat o‘qish): C bo‘sh 4,3 GB, D bo‘sh 130 GB. O‘chirish/ko‘chirish ro‘yxati ruxsat kutyapti; hech narsa o‘chirilmadi.

## 2026-12-23 — XM parol oynasi: haqiqiy sabab (PC logidan), faqat lokal
- Logda: parolsiz qolgan eski MT5 oynasi nusxa papkasini band qilgan, har yangi ochilish 1 s da yopilgan (kod 0). Ehtimol Python nusxani /config siz o‘zi ochib yuborgan.
- `vps/agent.mjs`: ochishdan oldin shu nusxadagi eski MT5 yopiladi; Python tekshiruvi 12 s kechroq; IPC timeout bo‘lsa qayta ochiladi; uninstall.exe/temp ham olib tashlandi. Zip yangi, testlar 63/63, soxta MT5 da sinaldi; Windows/XM da sinalmagan.
- PC: agent hozir C: dan ishlayapti; D:\LiderFX da eski nusxa va log qolgan (o‘chirilmadi).

## 2026-12-23 — 4-hisob (XM): qayta-qayta ochilish va parol oynasi (faqat lokal, push yo‘q)
- Sabab (kod + DB `IPC timeout`): 55 s javob bo‘lmasa agent oynani yopib, nusxani o‘chirib qayta ochardi. Endi oyna va nusxa qoladi, birinchi tekshiruv 180 s; kirmagan terminalga worker `mt5.login` qiladi.
- Kichraytirish: nusxaga MetaEditor/Tester kirmaydi, `MaxBars=5000`, yangiliklar o‘chiq, har ishga tushishda tarix keshi tozalanadi. Zip yangilandi.
- Soxta MT5 bilan sinaldi, testlar 63/63; haqiqiy Windows/XM da sinalmagan, hajm o‘lchanmagan.
- Keyingi: ruxsat bo‘lsa push+main, PC da `LiderFX-ornatish.bat`; C: da joy ~1 GB.
