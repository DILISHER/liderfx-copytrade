# LiderFX CopyTrade — Claude uchun qoidalar

Foydalanuvchi o'zbek tilida yozadi: javoblar ham o'zbekcha bo'lsin.

## Ish xotirasi (har sessiyada majburiy)

Suhbat tarixi sessiyalar va kompyuterlar orasida yo'qolishi mumkin. Shuning uchun ish holati **repoda** saqlanadi:

1. **Sessiya boshida** `docs/ish-jurnali.md` ni o'qing. Foydalanuvchi "qayerda to'xtagan edik" desa, javobni shu jurnaldan va `git log` dan bering.
2. **Har bir vazifa tugagach** (yoki sessiya oxirida, hatto ish yarim qolsa ham):
   - `docs/ish-jurnali.md` ning tepasiga yangi yozuv qo'shing: sana, nima qilindi, qaysi fayllar, nima tekshirildi/tekshirilmadi, keyingi qadamlar.
   - Doimiy sozlamalar o'zgargan bo'lsa (manzillar, skriptlar, deploy), `docs/saved-state.md` ni ham yangilang.
   - Commit qilib, darhol push qiling. Push qilinmagan ish konteyner yopilganda yo'qoladi.
3. Jurnalga **hech qachon** token, parol, MT5 login/parol yoki boshqa maxfiy ma'lumot yozilmaydi.

## Loyiha haqida qisqacha

- Frontend: Vite + React + TypeScript (`src/`), Telegram Mini App, Netlify'da: https://liderfx-copytrade.netlify.app
- Backend: `server/` (Node), MT5 nusxalash: `vps/`, `mql5/`, `windows/`
- Build: `npm run build`; backend testlari: `npm run test:backend`
- Batafsil: `docs/saved-state.md`, `docs/backend.md`
