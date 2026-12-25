# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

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
