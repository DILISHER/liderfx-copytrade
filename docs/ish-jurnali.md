# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

## 2026-12-26 — Sekinlik va kechikkan SL xabari tashxisi (kod o'zgarmadi)
- Sinov 16:26–16:35 UTC. Sabab 1: SL/TP boshqa brokerga (XM, ForexClub) aynan shu narxda ko'chiriladi → noto'g'ri tomonga tushadi → worker suradi → agent har ~1 s qayta yuboradi (183 marta). ForexClub nusxalari treyderdan oldin TP bilan yopilgan.
- Sabab 2: server (Render free 0.15 CPU) 91% gacha yuklandi; agent sinxron sikli 17 s → 70 s. Internet xatosi logda yo'q.
- Sabab 3: MT5 tarix so'rovi ~40 s kechikdi (sababi aniqlanmagan); tarix topilmasa closeTime UTC, openTime broker vaqti → "0 soniya".
- Sabab 4: server/index.mjs yopilganlar trackerini xabardan OLDIN o'chiradi (ochilgan vaqt va reply yo'qoladi).
- Keyingi qadam: foydalanuvchi ruxsati bilan tuzatish (copy.mjs, mt5_worker.py, server/index.mjs).

## 2026-12-26 — 1-bosqich tayyor (lokal, push QILINMAGAN)
- Treyder sahifasi: TP/SL/qo‘lda yopilgan bitimlar va foydadagi nusxalovchilar (30 kun, demo sanalmaydi). Reyting: oxirgi tugagan oy, kamida 5 bitim, namunaviy treyderlar olindi. Nom: CopyLider.
- Fayllar: server/{traderStats,copierResults,index}.mjs, vps/history.py, src (Leaderboard, TraderPage va nom), agent zip qayta yig‘ildi.
- Tekshirildi: build, backend va vps testlari, namunaviy ma’lumotda skrinshot. Haqiqiy MT5 da sinalmagan.
- Keyingi: ruxsat → push + Render deploy + kompyuterdagi agentni yangilash (TP/SL shusiz chiqmaydi). BotFather dagi bot nomini egasi o‘zgartiradi.

## 2026-12-26 — ulush yo‘qligi tasdiqlandi (kod o‘zgarmadi, push QILINMAGAN)
- Qaror: nusxalovchi haqidan treyderga ulush yo‘q; treyder botga obuna intizomi va statistika uchun to‘laydi; VIP puli treyderniki.
- Kutilmoqda: 1-bosqich (TP/SL statistika, CopyLider nomi) ga ruxsat; darslik foizi, to‘lov sayti, yuridik maqom.

## 2026-12-26 — foydalanuvchi narxlarni belgiladi, reja yangilandi (kod o‘zgarmadi, push QILINMAGAN)
- Qaror: treyder bot haqi 10$/oy; o‘z nusxa hisoblari 3 tagacha 30$, 4-dan 40$. Nusxalovchi 30$, qo‘shimcha 20$, max 3 hisob.
- Eski tariflar (Yulduz/Premium/VIP) va 30/70 ulush hujjatdan olindi.
- Kutilmoqda: nusxalovchi haqidan treyder ulushi, VIP puli to‘g‘ridan treyderga, darslik foizi, alohida sayt, yuridik maqom.

## 2026-12-26 — «treyder uchun bot» g‘oyasi muhokama qilindi (kod o‘zgarmadi, push QILINMAGAN)
- G‘oya: VIP obuna avtomati, to‘lamaganni chiqarish, TP/SL statistika, darslik sotish, har copy hisob 30$ (3 tagacha).
- Maslahat: pul to‘g‘ridan treyderga; TP/SL MT5 dan sanalsin (AI shart emas); to‘lov sahifasi bot tashqarisida.
- Kutilmoqda: 3 hisob kimniki, rejani shu modelga o‘tkazish roziligi.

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

## 2026-12-26 — yopilish xabari yo‘qolishi va vaqtlar (push QILINMAGAN)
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

## 2026-12-26 — umumiy fayllar xavfsizligi tuzatildi (push QILINMAGAN)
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
