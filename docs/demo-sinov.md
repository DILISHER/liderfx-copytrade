# Demo sinov: 2 treyder, 10 follower (2026-12-22)

Haqiqiy server (`server/index.mjs`) va haqiqiy PC agent (`vps/agent.mjs`) ishlatildi. MT5 va broker **soxta** (`scripts/sim/`): spred, komissiya, sirpanish yo'q, narxlar qo'lda berilgan. Shu sabab foyda raqamlari savdo sifatini ko'rsatmaydi, faqat hisob va nusxalash to'g'riligini tekshiradi. Telegram xabarlari tashqariga yuborilmadi.

Qayta ishga tushirish: `node scripts/sim/run.mjs` (sekin broker: `SIM_LATENCY=900`).

## Natija
Tekshiruvlar: 37/37 (broker kechikishi 0, 300 va 900 ms da).

## Statistika (USD)
| Hisob | Izoh | Boshida | Oxirida | Bitim | G'alaba | Natija | Profit Factor | Maks. pasayish |
|---|---|---|---|---|---|---|---|---|
| T1 | Treyder Temur | 10000 | 11750 | 4 | 75% | +1750 | 8.29 | 240 |
| T2 | Treyder Asror | 5000 | 5060 | 3 | 67% | +60 | 1.24 | 250 |
| F1 | proporsional | 1000 | 1175 | 4 | 75% | +175 | 8.29 | 24 |
| F2 | proporsional | 5000 | 5060 | 3 | 67% | +60 | 1.24 | 250 |
| F3 | fix 0.02 | 500 | 548 | 4 | 75% | +48 | 7 | 8 |
| F4 | foiz 50%, bitimni o‘zi yopadi | 2000 | 2575 | 4 | 75% | +575 | 5.79 | 120 |
| F5 | ikkala treyder | 10000 | 11951 | 7 | 71% | +1951 | 3.65 | 500 |
| F6 | basket 60/40 | 10000 | 11099 | 7 | 71% | +1099 | 4.31 | 200 |
| F7 | juda kichik balans | 50 | 74 | 4 | 75% | +24 | 7 | 4 |
| F8 | cent hisob (=$1000) | 1000 | 1000.12 | 3 | 67% | +0.12 | 1.24 | 0.5 |
| F9 | maks. lot 0.10 | 3000 | 3240 | 4 | 75% | +240 | 7 | 40 |
| F10 | pauza qiladi | 1000 | 1175 | 4 | 75% | +175 | 8.29 | 24 |

## Qanday nusxalandi

**1. T1 EURUSD BUY 1.00** — followerlarda ochiq nusxalar:

- F1: EURUSD 0.1 lot
- F3: EURUSD 0.02 lot
- F4: EURUSD 0.5 lot
- F5: EURUSD 1 lot
- F6: EURUSD 0.6 lot
- F7: EURUSD 0.01 lot
- F9: EURUSD 0.1 lot
- F10: EURUSD 0.1 lot

**2. T2 GBPUSD BUY 0.50** — followerlarda ochiq nusxalar:

- F1: EURUSD 0.1 lot
- F2: GBPUSD 0.5 lot
- F3: EURUSD 0.02 lot
- F4: EURUSD 0.5 lot
- F5: EURUSD 1 lot, GBPUSD 1 lot
- F6: EURUSD 0.6 lot, GBPUSD 0.4 lot
- F7: EURUSD 0.01 lot
- F8: GBPUSD 0.1 lot
- F9: EURUSD 0.1 lot
- F10: EURUSD 0.1 lot

**3. EURUSD TP** — followerlarda ochiq nusxalar:

- F2: GBPUSD 0.5 lot
- F5: GBPUSD 1 lot
- F6: GBPUSD 0.4 lot
- F8: GBPUSD 0.1 lot

**4. T1 XAUUSD SELL 0.50** — followerlarda ochiq nusxalar:

- F1: XAUUSD 0.05 lot
- F3: XAUUSD 0.02 lot
- F4: XAUUSD 0.25 lot
- F5: XAUUSD 0.48 lot
- F6: XAUUSD 0.28 lot
- F7: XAUUSD 0.01 lot
- F9: XAUUSD 0.1 lot
- F10: XAUUSD 0.05 lot

## Topilib tuzatilgan xatolar
1. Ikki treyderni kuzatgan followerda nusxalar bir-birini yopib, qayta ochilardi (4 o'rniga 24 ta; sekin brokerda 98 ta).
2. Broker sekin javob bersa (0.9 s), agent buyruqni qayta yuborib **465 ta dublikat** ochdi; SL o'zgartirish navbati ham to'lib, oqim to'xtab qolardi.
3. Agent qayta yonganda pozitsiyalar kelmasidan oldin amal qilishi mumkin edi; javob bermayotgan treyderning nusxasi yopilishi yoki qo'lda yopish bloki o'chib ketishi mumkin edi (kod ko'rib chiqishda topildi).

## Qaror qilingan
- Pauzada treyder yopsa, follower nusxasi ham yopiladi (amalga oshirildi).
- Kichik balansda 0.01 lot o'tkazib yuborilmaydi (o'zgarishsiz).

## Ochiq qolgan savollar (qaror sizniki)
- **Kichik balans**: $50 da eng kichik lot 0.01 proporsiyadan 2 barobar katta risk. O'tkazib yuborilsinmi?
- **Cent hisob**: proporsional lot USD ga aylantirib hisoblanadi, cent lot esa 100 marta kichik bo'lishi mumkin ($1000 cent hisob atigi $0.12 topdi). Brokeringizda 1 cent lot hajmini tekshirmasdan o'zgartirmadim.
- **Standart kuzatish**: treyder belgilanmasa, HAMMA treyder to'liq hajmda nusxalanadi.

## Sinalmagan
Haqiqiy MT5 terminali va `mt5_worker.py`, haqiqiy broker, Telegram ichida ko'rinish, Postgres bazasi.
