# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

## 2026-12-21 — Ilova CopyFX v2 prototipiga moslandi (copyfx-v2.html + CopyFX-handoff.md)

- Asosiy: kotirovka lentasi (/api/market), kapital grafigi + davr (1K/1H/1O/1Y/Max), Foyda/Nusxalar/Erkin qatori, "Treyder bo'ling" (→ MT5 Treyder qilish). Yangiliklar yo'q (manba yo'q).
- Treyderlar: qidiruv, Hammasi/Past risk/Eng foydali, kartada bosh harflar (AK), Drawdown/G'alaba/Risk; Basketlar/Squadlar pastda.
- Portfel tepasi (`PortfolioSummary.tsx`): Jami foyda, aylana taqsimot, Faol nusxalar, Oxirgi bitimlar; MT5 boshqaruvi pastda o'zgarmagan.
- Profil: markaz karta, statistika, Daromad/Kunlik grafiklari, Hisob/Xavfsizlik/Sozlamalar.
- Menyu: Asboblar, Kapital kartasi, Bozor/Savdo tahlili/Nusxalash/Moliya/Daromad.
- Uslub: `copyfx.css` oxiridagi "v2 prototipi" bloki (kulrang segment, markazdagi sarlavha, uppercase yorliqlar).
- Prototipdagi soxta narsalar (daraja %, KYC, Face ID, DNA moslik, yangiliklar) qo'shilmadi — ma'lumot manbasi yo'q.

---

## 2026-12-21 — Tezlik va MT5 sozlamalariga yo'l

- Sabab: har sahifa serverdan qayta yuklanardi, Telegram'siz esa 20–30 s kutardi.
- `backend.ts`: hisoblar/tarix uchun kesh (qayta kirganda darhol), so'rovlarni birlashtirish, 25 s timeout, Telegram'siz darhol xabar.
- MT5 sozlamalari (Treyder/Follower, hajm va risk, qaysi treyder, saqlash) Portfelda — o'zgarmagan, faqat Telegram ichida ko'rinadi.
- Menyu "Nusxalash (MT5)" va Profil qatori endi to'g'ridan-to'g'ri hisoblar va hajm sozlamalariga olib boradi.
- Select va lot maydonlari CopyFX uslubida, "Hajm sozlamasini saqlash" asosiy tugma.
- Soxta Telegram/server bilan tekshirildi: sahifaga qayta kirish ~0.1 s.

---

## 2026-12-21 — Menyu va Profil ajratildi (CopyFX v2 prototipi bo'yicha)

- Qoida (prototipdan): Menyu (☰) = asboblar; Profil = shaxsiy hisob.
- `DrawerMenu.tsx`: "Asboblar" sarlavhasi, balans kartasi (→ Hamyon), guruhlar Bozor / Savdo tahlili / Moliya, pastda "MT5 hisob ulash".
- `Profile.tsx`: markazlashgan profil kartasi (Tasdiqlangan belgisi), statistika, Mening hisobim / Xavfsizlik va sozlamalar / Yordam; takrorlar olib tashlandi.
- Sinov sahifasi (claude.ai artifact, faqat egasiga ko'rinadi) yangilandi. `main` ga hali qo'shilmagan.

---

## 2026-12-21 — Tugmalar tizimi (CopyFX)

- `src/copyfx.css`: yagona tugma tizimi — asosiy 48px ko'k, ikkinchi darajali kulrang, xavfli qizil; bosilganda siqilish, fokus halqasi, hover faqat sichqonchada; segment, chip, ikonka tugmalari bir xil balandlikda.
- Treyderlar: xavf chiplari endi kesilmaydi, saralash alohida qatorda.
- "Hisobni ulash" va "MT5 hisobni ulash" asosiy (ko'k) tugma; "O'chirish" qizil.
- Build o'tdi, 4 tab skrinshotda tekshirildi. MT5 formasi (login kerak) brauzerda ko'rilmadi.
- Keyingi: `main` ga qo'shish, Netlify'ga deploy (`NETLIFY_TOKEN`), Mini App `v=` versiyasini yangilash.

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
