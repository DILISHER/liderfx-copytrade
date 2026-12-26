# Ish jurnali arxivi

## 2026-12-26 — nom CopyLider, TON/kripto rad etildi (kod o‘zgarmadi, push QILINMAGAN)
- Qaror: ilova nomi «CopyLider»; to‘lov TON/kripto orqali bo‘lmaydi (demak Stars ham yo‘q).
- Taklif (tasdiq kutilmoqda): alohida saytda Payme/Click, mini appda to‘lov tugmasiz; obuna 400k/600k/1,2 mln so‘m, ulush 30/70; treyder tarifi 150k/300k/600k.
- Xavf: Telegram bot/mini app raqamli xizmatni faqat Stars bilan sotishni talab qiladi.
- Kutilmoqda: to‘lov usuli, ulush va narx, YaTT/firma/o‘zini o‘zi band qilgan maqomi.

## 2026-12-26 — narxlar qayta ko‘rildi (kod o‘zgarmadi, push QILINMAGAN)
- Foydalanuvchi: oldingi narxlar va 20% ulush juda arzon. Yangi taklif: ulush 30/70; obuna 1500/2500/5000 Stars; treyder tarifi 1000/2000/4000.
- Nom: foydalanuvchi CopyMoney, Copy Lider, Lider Copy ni so‘radi; tavsiya «LiderCopy».
- Kutilmoqda: ulush va narx, nom, treyderlarning hozirgi VIP narxi.

## 2026-12-26 — reja javoblar bo‘yicha yangilandi (kod o‘zgarmadi, push QILINMAGAN)
- Qaror: tariflar treyder va nusxalovchiga alohida; robot keyinroq. Treyder sahifasi: profil, statistika, darslik, VIP kanal, kanal boshqaruvi, daromad.
- Hujjatga Stars narxlari va so‘mdagi ulush qo‘shildi; obuna to‘lovini bot qabul qiladi (kanal pullik havolasi ulush bermaydi).
- Kutilmoqda: Stars, 20/80 va narxlar, nom (CopyMoney tavsiya etilmadi, «LiderFX»).

## 2026-12-26 — pul topish rejasi (kod o‘zgarmadi, push QILINMAGAN)
- Hujjat: «LiderFX: pul topish va rivojlantirish rejasi» https://claude.ai/artifact/B6VK8VaErTG1C8PwSpvFA7
- Taklif: statistika/reyting → tayyorgarlik → Stars to‘lovi va tariflar → darsliklar → trend filtri.
- Muhim: Telegram ichida raqamli sotuv faqat Stars; «CopyFX» RoboForex nomi; litsenziya bo‘yicha yurist kerak.
- Keyingi: foydalanuvchi rejani ko‘rib savollarga javob beradi, keyin 1-bosqich.

## 2026-12-26 — vaqt/xabar tuzatishi deploy qilindi, PC tozalandi
- 0c54baa `main`+branch, Render live; PC da `mt5_worker.py` yangilandi, 5 hisob qayta ulandi.
- D:\LiderFX dagi eski/sinov fayllari va C: dagi eski MT5 nusxalari (~1,1 GB) Korzinkaga ko‘chirildi (bo‘shatilmadi).
- Qoldi: `terminals`, `mt5-base`, `broker-finder`, `relay.env`, ikki `.bat`, `lfx-tozala.*` hisoboti.
- Tekshirilmadi: jonli bitimda yangi vaqt va qayta urinish.

## 2026-12-26 — yopilish xabari yo‘qolishi va vaqtlar (597c009 da deploy qilindi)
- Sabab: Telegram `fetch failed` (bitta yopilish kanalga bormagan); XM/ForexClub soati UTC+2 — «0 soniya», noto‘g‘ri Open/Close.
- `server/index.mjs`, `server/bot.mjs`: vaqt haqiqiy vaqtga o‘tkaziladi; Telegramga 3 marta qayta urinish.
- `vps/mt5_worker.py`: yopilgan bitim tarixi oralig‘i ±1 kun (PC agentga ham o‘rnatish kerak).
- Testlar o‘tdi; jonli bitimda tekshirilmagan. «Funded Pips Uzb» boshqa Telegram hisobidan ulangan — xabar bormaydi.

## 2026-12-26 — push, deploy, PC agent yangilandi, hisob papkalari qayta yaratildi
- `main` va ishchi branch e740f16; Render backend va sayt live. PC: `agent.mjs`, `find_broker.py` o‘rnatildi.
- Ochiq bitim yo‘qligi tekshirildi; 5 hisob o‘zi qayta yaratildi, broker qidirildi, ulandi (trade_allowed=true).
- Hajm: hisobga 12–19 MB, umumiy exe 206 MB; eski papkalar (1,3 GB) o‘chirildi.
- Tekshirilmadi: yangi usulda haqiqiy bitim nusxalash (foydalanuvchi sinov bitimi ochadi).
- D:\LiderFX da `lfx-*` sinov fayllari va `test-broker` qoldi (o‘chirishga ruxsat so‘ralgan).

## 2026-12-26 — umumiy fayllar xavfsizligi tuzatildi (597c009 da deploy qilindi)
- `vps/agent.mjs`: grafiklar `MQL5/Profiles` dan tozalanadi; umumiy faqat kod (.mqh/.mq5/.ex5), sozlama/grafik har hisobda alohida.
- PC sinovi: ikki hisob bir vaqtda (…7897, …1414), har biri o‘z hisobida, 13–14 MB, umumiy fayllar o‘zgarmadi; testlar o‘tdi.
- Tekshirilmadi: agent ichida to‘liq yo‘l, haqiqiy bitim. Eski hisoblarning MQL5 i hali alohida.

## 2026-12-25 — yangi hisob diskda 343 MB → ~13 MB (push QILINMAGAN)
- `vps/agent.mjs`: exe fayllar `D:\LiderFX\mt5-base` dan hardlink; MQL5 qidiruv terminalidan hardlink; nusxa grafiksiz ochiladi; o‘chirilgan hisob papkasi tozalanadi.
- O‘rnatilgan MT5 endi hisob uchun ishlatilmaydi (yangilanish so‘rardi); eski rejim: `MT5_USE_INSTALLED=1`.
- Tekshirildi: PC sinovi (ForexClub, ulandi, trade_allowed=true, 12.5 MB), testlar o‘tdi.
- Tekshirilmadi: agent ichida to‘liq yo‘l (PC ga o‘rnatilmagan), grafiksiz nusxada haqiqiy bitim.
- Keyingi: «push qil» → push, main, deploy, PC agentni yangilash (agent.mjs, find_broker.py); D:\LiderFX dagi lfx-* sinov fayllari va test-broker ni ruxsat bilan o‘chirish.

## 2026-12-25 — har qanday broker o‘zi ulanadi, nusxalar o‘zi yangilanmaydi (push QILINMAGAN)
- Yangi broker ulanmasligi: MT5 server manzilini bilmagan. `vps/find_broker.py` alohida terminalda «Открыть счет» ga broker nomini yozib qidiradi; `agent.mjs` yangi hisobda o‘zi chaqiradi.
- Yangilanish so‘rovi: nusxalardan MetaEditor/Tester o‘chirilgani uchun MT5 ularni qayta yuklardi. Endi o‘chirilmaydi, asosiy MT5 dan sinxronlanadi, nusxalarda liveupdate bloklanadi.
- PC’da sinaldi: ForexClub (ro‘yxat qo‘lda qo‘yib, hisob tasdiqlandi), RoboForex qidiruvi (yashirin oyna). Testlar o‘tdi.
- Sinalmagan: agent ichidagi avtomatik yo‘l, liveupdate bloki. PC’da sinov fayllari qoldi (`D:\LiderFX\lfx-*`, `test-broker`).
- Keyingi: «push qil»dan so‘ng PC agent (agent.mjs, find_broker.py) yangilanadi.

## 2026-12-25 — XM simvol nomi va nusxa tezligi (push qilindi)
- XM sababi: treyder (Exness) `BTCUSDm`, XM’da `BTCUSD` — nom mos kelmagan. Forexda ham shunday edi; `XAUEURm` esa oltin (XAUUSD) deb ochilishi mumkin edi.
- `vps/liderfx_symbols.py`: juftliklarda broker qo‘shimchasi (m, c, micro...) olib tashlanadi; testlar `vps/test_symbols.py`.
- Tezlik (MT5 jurnali): agent ~0.1 s da yuboradi, broker bajarishi 0.4–1.7 s (ping ~220 ms). `vps/agent.mjs`: treyderda o‘zgarish bo‘lsa darhol nusxalanadi.
- Tekshirildi: symbol testlari 6, vps 24, backend 68, agent va akkaunt smoke. Haqiqiy XM bitimida sinalmagan.
- PC agent yangilandi (22:31), 4 hisob ulangan. XM’da haqiqiy bitim hali sinalmagan.

## 2026-12-25 — hisob nomi, qayta ulanish, balans (push qilindi)
- Nom: ✓ bosilmasa yo‘qolardi; endi yozilgan zahoti saqlanadi, serverdagi eski ro‘yxat bosib ketmaydi.
- Qayta ulanish: MT5 avtomatik yangilanishi (build 6410), agent kutmay qayta ochgan. `vps/agent.mjs` endi kod 0 bo‘lsa 90 s kutadi; zip qayta yig‘ildi.
- Portfel: nusxalovchi kartasida treyder ismi o‘rnida balans.
- Tekshirildi: build, testlar 68+24, agent smoke, namunada nom saqlanishi. 90 s kutish haqiqiy yangilanishda sinalmagan.
- PC agent yangilandi (21:48), 4 hisobning hammasi tasdiqlandi. Ochiq: XM hisobida «symbol topilmadi: BTCUSDm».

## 2026-12-25 — keyin ulangan hisobga treyder tanlash (push qilindi)
- Sabab: 55k nusxalovchiga treyder biriktirilmagan; boshqa hisob shu treyderni kuzatgani uchun tugma yopiq qolardi (`Subscribe.tsx`). Endi bo‘sh hisob bo‘lsa tugma ochiq.
- Treyder profili: juftlik yorlig‘i olindi, o‘rnida ixcham «Treyder haqida».
- Oylik natija: C variant (doiralar + jami foiz) tanlandi va qo‘yildi.
- Tekshirildi: build, testlar 68/68, namunada skrinshot. Haqiqiy hisobda sinalmagan.

## 2026-12-25 — obuna narxi, oylik natija, «Treyder haqida» (push qilindi)
- «Obuna narxi» paneli treyder profilidan Profil → To‘lov usullariga (`PaymentsPage.tsx`). Oylik natija — rangli kataklar.
- Profildagi server yozuvi o‘rniga bosib ochiladigan «Treyder haqida» (ro‘yxatdan o‘tishda to‘ldirilgan maydonlar; havola, @nom, telefon serverda olib tashlanadi). Backend ham o‘zgardi.
- Tekshirildi: build, testlar 68/68, namunaviy ma’lumotda skrinshot. Haqiqiy serverda sinalmagan.

## 2026-12-25 — tezlashtirish va treyder profili (push qilindi)
- Sabab: server Oregon (bepul tarif), baza Tokio, so‘rovlar birin-ketin. Endi parallel, ulanish ochiq turadi, qurilma tekshiruvi 30 s keshda, CORS keshlanadi.
- Ilova oxirgi ma’lumot bilan darhol ochiladi (`src/utils/cache.ts`, «yangilanmoqda…»). Treyder profili: sarlavha olindi, ko‘rsatkichlar va oylik natija ixcham, Risk bosib ochiladi.
- Tekshirildi: build, testlar, mahalliy Postgres + 100 ms kechikishda 2–3 barobar tez. Haqiqiy serverda o‘lchanmagan.
- Keyingi (ruxsat kerak): server va bazani bitta yaqin mintaqaga (Frankfurt) ko‘chirish; bepul tarif uxlashi.

## 2026-12-25 — «Orqaga» ilovani yopib qo‘yishi tuzatildi (push QILINMAGAN)
- Bo‘limlar tarixi saqlanadi: orqaga → oldingi bo‘lim → Asosiy. Menyu/oyna ochiq bo‘lsa avval u yopiladi. Asosiyda Telegram yopishdan oldin so‘raydi (`enableClosingConfirmation`).
- Fayllar: `src/App.tsx`, `src/hooks/useTelegram.ts`.
- Tekshirildi: build, testlar, namunada 5 ta yo‘l. Haqiqiy telefonda sinalmagan.

## 2026-12-25 (kech) — qaytish tugmasi va mayda tuzatishlar (ruxsat berildi: push, main, deploy)
- «Orqaga»: ichki oynalarda ☰ o‘rnida ← va Telegram BackButton (`src/hooks/useBack.ts`, App, TopBar). Treyder profili ro‘yxat ichida emas, alohida ochiladi.
- Kapital paneli ixcham; saralash qidiruv ichida; «strategiya» so‘zi olindi (yozuv tanlangan tilda); til tanlansa orqaga qaytadi; «Avatar URL» olindi; Asosiyda «Nusxalovchi».
- Tekshirildi: build, backend testlari, namunada orqaga qaytish. Haqiqiy Telegram’da sinalmagan.

## 2026-12-25 — 11 ta ekran o‘zgarishi
- Asosiy: treyder tanlanmagan panel va «Yopilgan bitimlar tarixi» olindi, kapital shrifti kichraydi. Treyderlar: izoh, LIVE, xavf filtri olindi; kartalar ixcham; risk ikonkasi spidometr.
- Portfel: pul haqidagi yozuv Yordam → Xavfsizlikka; login bir marta. Profil: «Nusxalovchi», Telegram rasmi (`GET /api/me/photo`).
- Tekshirildi: build, backend testlari, mt5:accounts smoke, namuna skrinshotlar. Telegram rasmi haqiqiy botda sinalmagan.

## 2026-12-24 (yakun) — push, main va deploy ruxsati berildi; ertaga davom etiladi
- Chiqdi: ochilgan nuqtadan strelka, to‘liq kirish chizig‘i (SELL qizil, BUY yashil), SL/TP da faqat pul, yangi agent zip, o‘rnatuvchi tuzatishi. PC agent yangi kodda.
- Ertaga: (1) haqiqiy bitimda bot/kanal rasmi va bitta bitimni yopishni sinash; (2) ForexClub hisobi ulanmayapti (server topilmayapti), qayta ulash; (3) treyder tanlamagan nusxalovchilar treyder tanlasin, lot 0.01.
- Keyinroq: to‘lov usuli, AI agent, yurist savollari, sent hisoblar loti, C-tozalash.bat.

## 2026-12-24 — Kirish chizig‘i rangli, butun kenglikda (push QILINMAGAN)
- SELL — qizil, BUY — yashil; chiziq, strelka, yozuv va narx tegi bir rangda (`shared/mt5-draw.mjs`).
- Tekshirildi: build, backend testlari, SELL va BUY namuna rasmi.

## 2026-12-24 — SL/TP yozuvidan narx olib tashlandi (push QILINMAGAN)
- Grafikda chiziq ustida faqat `SL −$…` / `TP +$…`; o‘ng chetdagi narx teglari qoldi (`shared/mt5-draw.mjs`).
- Tekshirildi: build, backend testlari, namuna rasm.

## 2026-12-24 — PC agent yangilandi; zip eskirib qolgani topildi (bu qism push QILINMAGAN)
- a4eb21e da `downloads/liderfx-mt5-windows.zip` qayta yig‘ilmagan edi. PC’ga agent.mjs, copy.mjs, mt5_worker.py to‘g‘ridan-to‘g‘ri yozildi, agent qayta yoqildi (D:\LiderFX\LiderFX-agent-qayta-yoqish.bat).
- Lokal: zip qayta yig‘ildi; o‘rnatuvchi band `app` papkasida to‘xtamaydi (`windows/LiderFX-ornatish.bat`).
- Keyingi: push ruxsatidan keyin zip serverga chiqadi. Unga qadar o‘rnatuvchini yurgizmang (eski agentni qaytaradi).

## 2026-12-24 — a4eb21e push + deploy; keyin ochilish nuqtasi va SL/TP puli (bu qismi push QILINMAGAN)
- Branch va main = a4eb21e, Render backend va static live. Push oldidan ochiq bitim yo‘q edi.
- Yangi (lokal): grafikda kirish chizig‘i ochilgan shamdan strelka bilan, SL/TP yonida pul (`moneyAt`, shared/mt5-draw.mjs). Bot, kanal, ilova bir xil.
- Tekshirildi: build, backend testlari, namuna rasm. Haqiqiy bitimda sinalmagan.

## 2026-12-24 — Skrinshot MT5 mobil ekrani bilan bir xil (push QILINMAGAN)
- Bot/kanal rasmi: MT5 Android ko‘rinishi (holat satrisiz), “SELL…/OCHILDI/BITIM YOPILDI” yozuvlari olindi. Ilovadagi jonli grafik ham shu chizma: `shared/mt5-draw.mjs`.
- Shamlar M1×60 → M5×100 + spred (mt5_worker.py, PC agent yangilangach; ungacha M1). Yangi: `@napi-rs/canvas`, `server/fonts/`.
- Tekshirildi: build, backend 66, vps 24, smoke mt5 37, agent 11, namuna rasm. Render’da, haqiqiy MT5 va Telegramda sinalmagan.

## 2026-12-23 — Jonli grafik va treyderning MT5 ranglari (push QILINMAGAN)
- Interaktiv grafik arxivda: `arxiv/`, tag `arxiv/interaktiv-grafik`. Ilovada endi harakatsiz jonli M1 grafik, SL/TP yorliqlari bilan (shamlar yana 60 ta).
- Treyder kartasida “Grafik ko‘rinishi” (4 ko‘rinish yoki o‘z ranglari) → `mt5_accounts.chart_theme`; bot/kanal skrinshotlari va nusxalovchi grafigi shu ranglarda.
- Tekshirildi: build, backend 66, vps 24, smoke mt5 37, agent 11, preview. Haqiqiy MT5 va Telegramda sinalmagan.
- ✕ ishlashi uchun push’dan keyin PC agentni yangilash kerak.

## 2026-12-23 — Bitta bitimni yopish, MT5 ko‘rinishidagi grafik (push QILINMAGAN)
- Portfelda nusxa bitim yonida ✕ (tasdiq bilan); buyruq `close:<ticket>` → agentga `close_one`. Grafik: M1/M5/M15, surish, zoom, kesishma, to‘liq ekran; shamlar 60→180.
- Fayllar: server/{index,bot}.mjs, vps/{agent,copy}.mjs, mt5_worker.py, LiveChart, Portfolio, backend.ts, copyfx.css, testlar.
- Tekshirildi: build, backend 65, vps 24, smoke mt5 33, agent 11, preview (namuna). Haqiqiy MT5 da sinalmagan.
- Push’dan keyin PC agentni `LiderFX-ornatish.bat` bilan yangilash SHART (aks holda ✕ “agentni yangilang” deydi).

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

## 2026-12-23 — Interfeys bir o‘lcham kichik (push + sayt deploy)
- `html { zoom: .92 }` (`src/index.css`, `.lock` `copyfx.css`). Namunada tekshirildi.
- Keyingi: ruxsat bo‘lsa push+deploy. Agentni PC da `LiderFX-ornatish.bat` bilan yangilash kerak.

## 2026-12-23 — Followerda ikki marta ochilish (push + deploy 7ed49ea)
- Sabab: terminal yangi pozitsiyani 2 s dan kech yuborsa agent ochishni qayta yuborardi. Foydalanuvchi talabi: kutishsiz; worker order oldidan nusxa bor-yo‘qligini tekshiradi (`mt5_worker.py`), zip yangilandi.
- Testlar o‘tdi; haqiqiy MT5 da sinalmagan, PC logi o‘qilmadi.
- Keyingi: deploy, PC da `LiderFX-ornatish.bat` bilan agentni yangilash.

## 2026-12-23 — Kanalga botdagidek xabar (push + deploy 7ed49ea)
- Treyder kanaliga grafik+lot+pul bilan ochilish, SL/TP tahriri, yopilish javobi ketadi (tugmalarsiz). Yangi jadval `channel_posts`.
- Fayllar: `server/channels.mjs`, `server/index.mjs`, `Channels.tsx`. Testlar o‘tdi, soxta Telegram bilan sinaldi.
- Keyingi: ruxsat bo‘lsa push (branch+main) va sayt deploy.

## 2026-12-23 — Statistika sahifasi (branch push + sayt deploy a84451f; main ham push 7d01f7e, backend live)
- Soat bo‘yicha grafik olib tashlandi; simvollar qayta chizildi; ochilish vaqti, kunlik bitim soni, lot statistikasi qo‘shildi.
- Fayllar: `src/components/TradeStats.tsx`, `TradingPages.tsx`, CSS. Build va namunada tekshirildi.
- Keyin simvol, ochilish vaqti va lot panellari bosib ochiladigan qilindi.
- Keyingi: foydalanuvchi ko‘rib ruxsat bersa push + deploy.

## 2026-12-23 — Treyder sahifasi (TraderPage.tsx), balans, menyu (push + deploy 7ed49ea)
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
- Keyin (push + deploy 7ed49ea): balansni yashirish (Asosiy kapital + menyu Hisob holati), "24 kun"→"21 kun", "Kuzatilayotgan treyderlar" faqat ro'yxatdan o'tgan copy-traderga. Build va brauzerda tekshirildi.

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

## 2026-12-21 — Broker ulash soddalashtirildi, menyu tozalandi (`copyfx-dizayn-2`)

- "Broker ulash" (`Mt5AccountLink`): Demo/Real/Prop tanlovi va real-pul tasdig'i olib tashlandi (`accountType` serverga default `demo` bo'lib ketadi). Qolgani: rol, login, server, parol.
- Registratsiyadagi `BrokerSection`: faqat "Hisobga nom bering", login, server (valyuta, leverage, usul, balans, equity, izoh, tur/platforma olib tashlandi).
- Menyu: Portfel va Bozorlar bandlari olib tashlandi; o'rniga "Hisob holati" suzuvchi paneli (follower hisoblar equity/balans/ochiq P&L, bosilsa Portfel). Sozlamalar/Xavfsizlik va Ro'yxatdan o'tish faqat Profilda.
- Profil: "Real" ko'rsatkichi o'rniga "Follower"; Portfel kartasida hisob turi yozuvi olib tashlandi.
- Tekshirildi: build; soxta API bilan skrinshotlar. Tekshirilmadi: haqiqiy backend.

---

## 2026-12-21 — Tuzilmani qayta tashkil qilish (`copyfx-dizayn-2`)

- Hamyon sahifasi (`WalletPage.tsx`) va "MT5 hisoblar" sahifasi olib tashlandi; broker balansi + hisoblar endi Portfelda (faqat ulangan hisoblar, MT5 ulash tugmasi yo'q).
- Menyudan Bildirishnomalar olib tashlandi (qo'ng'iroqcha yuqori panelda qoladi). Yuqori paneldagi DEMO/REAL belgisi va Asosiy/Portfeldagi rejim almashtirgich olib tashlandi (`tradingMode` holati yo'q).
- Asosiy: har bir follower hisob uchun "Nusxalanayotgan treyderlar" paneli (equity, ochiq P&L, yopilgan bitimlar grafigi, ochiq bitimlar + jonli grafik). Yopilgan bitimlar "Pozitsiyalar va tarix" da.
- Yangi ekran `connect` ("Broker ulash"): `Mt5AccountLink.tsx` qayta yozildi (seg tugmalar, katta maydonlar, btn-primary). `BrokerSection.tsx` ham shu uslubda (o'zbekcha belgilar).
- Portfeldan demo nusxalar/basket/squad bo'limlari olib tashlandi (`stopBasket` ham). Kerak bo'lsa git tarixidan qaytariladi.
- Tekshirildi: `npm run build`; soxta API bilan skrinshotlar (Asosiy, Portfel, Profil, Broker ulash, menyu). Tekshirilmadi: haqiqiy backend, haqiqiy MT5 ulash jarayoni, yorug' mavzu.

---

## 2026-12-21 — Profil va menyu takrorini bartaraf qilish (`copyfx-dizayn-2`)

- Muammo: Profilda Hisob/Tahlil/Sozlamalar ro'yxati menyu (DrawerMenu) bilan bir xil edi.
- `src/components/Profile.tsx`: navigatsiya ro'yxatlari olib tashlandi; endi shaxsiy ma'lumot: sarlavha va ko'rsatkichlar, "Mening MT5 hisoblarim" (backenddan, login maskalangan), "MT5 hisob ulash", "Xavfsizlik, til va mavzu", "Ro'yxatdan o'tish". Bo'limlarga o'tish faqat menyuda.
- Tekshirildi: `npm run build` o'tdi; Profil skrinshoti xatosiz. Tekshirilmadi: haqiqiy MT5 hisoblar bilan ro'yxat ko'rinishi.

---

## 2026-12-21 — CopyFX prototip dizayni (2-bosqich), branch `copyfx-dizayn-2`

- Yangi: `src/components/InfoTip.tsx` (atamalar yonida "!" izohi, pastdan sheet), `src/hooks/useCountUp.ts` (Asosiy ekrandagi kapital raqami sanab chiqadi).
- O'zgardi: `TraderDetail.tsx` (ROI/G'alaba/Drawdown bir qatorda + Umumiy/DNA/Bitimlar tablari), `TraderCard.tsx` (3 ustunli risk o'lchagich), `Dashboard.tsx` (izohlar), `Sparkline.tsx` (chizilish animatsiyasi), `copyfx.css` (yangi stillar, neytral tab, tekis hero).
- Tekshirildi: `npm run build` o'tdi; 390x844 skrinshotlar (Asosiy, Treyderlar, trader profili, izoh sheet, DNA tab) xatosiz.
- Tekshirilmadi: `npm run test:backend` (backend o'zgarmadi); haqiqiy MT5 ulangan holat; yorug' mavzu; Netlify deploy.
- Raqamlar o'ylab topilmadi (ticker va "Moslik %" qoldirildi: haqiqiy kotirovka/DNA kerak).
- Keyingi: branchni main bilan birlashtirish (foydalanuvchi tasdig'i bilan), Portfel/Profil/Hamyonga izohlar qo'shish.

---

## 2026-12-21 — Token tejash chegarasi

- `CLAUDE.md`: sessiya boshida jurnalning faqat tepasi (2–3 yozuv) o'qiladi; 100 qatordan oshsa eski yozuvlar `docs/ish-jurnali-arxiv.md` ga ko'chiriladi.

---

## 2026-12-21 — Ish xotirasi tizimi

**Qilindi:**
- `CLAUDE.md` qo'shildi: Claude har sessiya boshida shu jurnalni o'qiydi va har vazifadan keyin yangilab, commit + push qiladi.
- Shu jurnal (`docs/ish-jurnali.md`) yaratildi, oldingi ishlar qisqacha kiritildi.

**Sabab:** kechagi suhbat (CopyFX dizayni) Claude tarixida ko'rinmadi. U boshqa joyda (kompyuterdagi Claude Code yoki boshqa akkaunt) qilingan bo'lishi mumkin. Endi holat repoda saqlanadi.

**Keyingi qadamlar:**
- CopyFX dizayni Netlify'ga chiqarilganini tekshirish (`npm run deploy:netlify`, `NETLIFY_TOKEN` kerak).
- Mini App manzilidagi `v=` keshni yangilash versiyasini tekshirish.
- `docs/saved-state.md` ga CopyFX dizayni haqida qo'shish.

---

## 2026-12-20 / 21 — CopyFX dizayni (`main` ga qo'shildi, PR #1)

**Commitlar:** `2440583`, `8c347d0`, merge `61c5174`

- Qorong'i CopyFX ranglari (`src/copyfx.css`), TopBar, chap DrawerMenu.
- Pastki navigatsiya: Asosiy, Treyderlar, Portfel, Profil.
- Hamyon (`WalletPage`): ulangan MT5 hisoblarining balans/equity/marjasi.
- Kripto birjalar olib tashlandi, faqat MT5 Forex.
- Asosiy: Demo/Real, broker, umumiy kapital, ochiq P&L, bo'sh marja, g'alaba %, tavsiya etilgan treyderlar.
- Treyder kartasi: ROI, drawdown, g'alaba, risk, "Nusxalash".
- Portfel: avval natijalar, MT5 ulash formasi pastda.
- Sozlamalar: kalitni `localStorage` da ochiq saqlagan soxta 2FA olib tashlandi.

**Tekshirilmagan:** Netlify'ga deploy qilinganmi — noma'lum.

---

## 2026-12-17 / 18 — Dashboard va navigatsiya

- Dashboard: PnL grafik panellari (har bitim ustunlari, potensial egri, kunlik egri).
- Tab almashganda yuqoriga scroll, menyu bosilish effekti.
- Gold (qora-oltin) mavzu sinab ko'rildi va qaytarib olindi.
- Tarix saqlanishi tuzatildi (180 kun), Dashboard React #310 xatosi tuzatildi.
- Keshni yangilash versiyalari: `v=20261217...`, `v=20261218menu2`.

## 2026-12-14 gacha

- Backend, Telegram `initData` tekshiruvi, Postgres/Supabase, MT5 nusxalash worker'i — batafsil `docs/saved-state.md` va `docs/backend.md`.
