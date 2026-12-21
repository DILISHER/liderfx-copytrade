# Ish jurnali

Eng yangi yozuv tepada. Har bir ish sessiyasidan keyin yangilanadi (qoidalar: `CLAUDE.md`).
Maxfiy ma'lumot (token, parol, MT5 login) bu yerga yozilmaydi.

---

## 2026-12-21 — Yangi yo'nalish: copy-trade marketplace (spec)

- Shazi eski ishni to'xtatib, marketplace g'oyasini berdi: treyderlar signal sotadi, profil statistikasi, VIP kanal (avto obuna/chiqarish), darsliklar, MT5 avto/qo'lda nusxalash, bitim xabarlari (SL/TP o'zgarish tarixi bilan). Narx: follower $30/oy, +$10 har qo'shimcha hisob (5 tagacha). Uy PC = VPS.
- Baholash va bosqichli reja berildi; Shazi "avval batafsil spec" ni tanladi.
- Spec Claude Doc'da: "LiderFX copy-trade marketplace: texnik spec" (claude.ai artifact QMJS4uKKLXPCvgncbd8x3j).
- Tavsiya: mavjud `vps/mt5_worker.py`, `liderfx_symbols.py`, initData auth qayta ishlatiladi; Mini App ekranlari va ma'lumotlar tuzilmasi yangidan.
- Kod o'zgartirilmadi.

**Keyingi qadamlar:** spec'dagi ochiq savollarga javob (treyder tarifi, $30 bo'linishi, brokerlar, uy PC RAM/UPS), keyin 1-bosqich (MVP) kodini boshlash.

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
