# Telefon-only copy: VPS arxitekturasi

Maqsad: **treyder ham, copy-trader ham faqat telefonda** ishlaydi. Kompyuter, terminal, EA — hech kim ochmaydi. Buni faqat VPS (yoki API) bilan qilish mumkin, chunki MT5 mobil ilovasida EA va WebRequest yo'q.

## Oqim

```
Telefon (Mini App)                     Backend (Render)                 VPS (Windows, 24/7)
─────────────────                      ─────────────────                ────────────────────
hisobni ulash  ──HTTPS, session──▶  mt5_accounts (AES-256-GCM)
sozlamalar     ──HTTPS──────────▶  settings / relay proxy
                                              ▲
                                              │ agent token (HTTPS)
                                              │
                                   VPS agent ──┴──▶ MT5 terminal #1 (treyder)
                                                    MT5 terminal #2 (follower)
                                                    relay (localhost)
```

- Telefon hech qachon MT5 parolini qayta ko'rmaydi.
- VPS agent hisoblar ro'yxatini backenddan oladi, har biri uchun alohida portable MT5 nusxasini ishga tushiradi, EA ni chartga ulaydi.
- Relay VPS ichida `127.0.0.1:8791` da turadi; EAs unga yozadi. Tashqariga port ochilmaydi.

## Nima qilindi (repo)

- `mt5_accounts` jadvali + `server/migrations/002_mt5_accounts.sql`.
- `POST /api/mt5/accounts` — telefon sessiyasi bilan hisob ulash; parol **AES-256-GCM** bilan shifrlanadi.
- `GET /api/mt5/accounts` — faqat niqoblangan login, server, holat.
- `DELETE /api/mt5/accounts/:id`.
- `GET /api/agent/accounts` — VPS agent uchun ( `X-Agent-Token: MT5_AGENT_TOKEN` ), parol ochiladi.
- `POST /api/agent/accounts/:id/status` — `pending | deployed | error | stopped`.
- Ilovada `Menyu → Account and security → MT5 hisobni ulash` (telefon formasi + holat).

## Xavfsizlik qoidalari

- Kalit `SESSION_SECRET` dan HKDF bilan olinadi; alohida env shart emas.
- Parol telefonga qaytmaydi, logga yozilmaydi, javobda `secret` maydoni yo'q.
- `MT5_AGENT_TOKEN` faqat Render env va VPS agentda; yo'q bo'lsa agent endpointlari 503.
- **Master parol = to'liq savdo huquqi.** Shuning uchun birinchi oylar faqat demo hisob; live faqat aniq rozilik, kichik lot va `killSwitch` bilan.
- VPS'da `accounts.json`/`config.ini` kabi fayllarda parol ochiq turmasin: agent ularni ishga tushirish paytida yaratib, darhol o'chiradi.

## VPS talabi

| Parametr | Qiymat |
| --- | --- |
| OS | Windows Server 2019/2022 (yoki Windows 10/11 Pro) |
| CPU / RAM | 4 vCPU / 8 GB (har terminal ~300-600 MB) |
| Disk | 100 GB SSD |
| Tarmoq | 24/7, RDP |
| Narx | ~$15-30/oy |

Har bir hisob uchun alohida MT5 nusxasi (portable) kerak; 5-8 hisob bitta 8 GB VPS ga sig'adi.

## Keyingi qadamlar

1. VPS olinadi → `MT5_AGENT_TOKEN` va RDP.
2. `vps/setup.ps1` (bir buyruq) Node + MT5 + relay + agent o'rnatadi.
3. Agent `GET /api/agent/accounts` dan hisoblarni olib terminal ochadi.
4. Follower EA `queue` dan olib `OrderSend` qiladi (hoziroq yozilmagan — eng katta qolgan ish).
5. Demo → kichik live → kengaytirish.


## Variant: o'z kompyuteringiz mini-VPS sifatida

VPS sotib olinmaguncha **o'z Windows kompyuteringiz** server bo'lib turadi. Telefon
tomoni o'zgarmaydi: hisob Mini App'da ulanadi, kompyuter uni ko'taradi.

| | O'z kompyuteri | Haqiqiy VPS |
| --- | --- | --- |
| Narx | 0 | ~$15-30/oy |
| 24/7 | yo'q: uxlasa/o'chsa/to'xtasa | bor |
| IP | uy IP (o'zgarishi mumkin) | doimiy |
| Elektr/internet uzilsa | to'xtaydi | davom etadi |
| Sinov uchun | juda yaxshi | ortiqcha |

Ishga tushirish (bitta ustaxona):

1. Render -> Environment -> `MT5_AGENT_TOKEN` (40+ belgi) -> Save.
2. Windows: MT5 o'rnatiladi va demo hisobga kiriladi.
3. `windows/1-OCHISH.bat` -> 6 qadamni o'zi bajaradi: Node, token (tekshiradi), MT5,
   powercfg (uxlamaslik), sozlamalar, avtostart + agent.
4. Telefonda hisob ulanadi -> 15 soniyada holat `Ishlayapti`.
5. `2-AGENT-LOG.bat` - log; `3-TOXTATISH.bat` - to'xtatish.

Ustaxona tokenni backendda **oldin tekshiradi** (401/503 bo'lsa qayta so'raydi), shuning
uchun noto'g'ri token bilan behuda kutish bo'lmaydi. Agent bitta nusxada ishlaydi
(`agent.lock`), avtostart va qo'lda ochish to'qnashmaydi.

Agent (`vps/agent.mjs`) nima qiladi: backenddan hisoblarni oladi, har biri uchun
alohida portable MT5 nusxasini yaratadi va `terminal64.exe /portable /login ...
/server ...` bilan ochadi; holatni backendga yozadi; hisob o'chirilsa terminalni
yopadi. Parol diskka yozilmaydi.

Test: `npm run smoke:agent` (11 tekshiruv, dry-run).

## Hozirgi holat

Hisob ulash va shifrlash **ishlaydi** (`smoke:mt5:accounts`). PC agent ham ishlaydi (`smoke:agent`): hisobni olib terminal ochadi. EA `OrderSend` hali yozilmagan, shuning uchun hozir order ochilmaydi.

## Copy engine (treyder -> follower)

Agent har bir hisob uchun doimiy Python worker ochadi (`vps/mt5_worker.py`,
`WORKER_ACTION=stream`). Worker har soniyada pozitsiyalarni yuboradi, agent esa
`vps/copy.mjs` qoidalari bilan farqni hisoblab followerga buyruq beradi.

- Lot: `treyder loti x (follower balansi / treyder balansi)`, 0.01–5 qadam 0.01.
  Boshqa rejimlar: `MT5_COPY_FIXED_LOT`, `MT5_COPY_MULT`.
- Har bir nusxaga `LF:<treyder ticket>` comment yoziladi — shu bilan qayta
  ochilish va dublikat oldini olinadi (holat faylsiz, stateless).
- SL/TP o'zgarishi `TRADE_ACTION_SLTP` bilan ko'chadi.
- Treyder pozitsiyasi yopilsa, follower pozitsiyasi ham yopiladi.
- `magic = 770077` bo'lgan pozitsiyalar qayta ko'chirilmaydi (aylanma yo'q).
- Xato 3 marta takrorlansa, o'sha amal to'xtatiladi.
- Demo-only: live hisob uchun `MT5_ALLOW_LIVE=1` shart.
- Kill switch: `%LOCALAPPDATA%\LiderFX\PAUSE` fayli yoki `MT5_COPY_ENABLED=0`.

Testlar: `npm run test:backend` (lot, diff, close, modify — 17 tekshiruv).
