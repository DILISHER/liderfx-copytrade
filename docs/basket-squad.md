# Basket va Squad qanday ishlaydi

## Basket — ishlaydi (haqiqiy nusxalashga ulangan)
Bir follower bir nechta treyderni ulush bilan nusxalaydi.
- Portfel → Nusxa hajmi va risk → treyderlarni belgilash → ulush % (jami ≤ 100).
- Lot = treyder loti × (follower balansi × ulush) / treyder balansi.
- Misol: $10 000, 60/40. Temur ($10 000) 1.00 lot ochsa 0.60; Asror ($5 000) 0.50 lot ochsa 0.40.
- Ulush faqat proporsional rejimda. Ulush berilmagan treyder to'liq balans bo'yicha nusxalanadi.
- Server yangilanmaguncha (main ga merge) ulush ishlamaydi.

## Squad — faqat qoida va testlar (`vps/squad.mjs`), ilovaga ulanmagan
Taklif: **pul yig'ilmaydi**. Har a'zo o'z MT5 hisobida qoladi, foyda va zarar o'ziniki.
- Qo'shilish: eng kam balans, a'zolar chegarasi, bir odam bir marta.
- Treyder haqi (masalan 20%) faqat yangi foydadan (high-water mark). Zarardan keyin avval eski cho'qqi qoplanadi.
- Chiqish: a'zo istalgan payt chiqadi.
- Haq hozircha faqat hisoblanadi, pul yechilmaydi.

| Holat | Natija |
|---|---|
| A $1000, +100 | haq 20 |
| keyin −50 | haq 0 |
| keyin +80 | haq faqat 30 dan = 6 |

Umumiy pulli (PAMM) variant qilinmadi: brokerning PAMM/MAM xizmati va birovning pulini boshqarish uchun ruxsatnoma kerak bo'ladi (yurist bilan tekshiring).

Ulash uchun keyingi ish: server jadvallari, API va Squad ekrani.
