# Own MT5 copy relay — no MetaAPI, no per-user third-party fee

**Current repo status:** dry-run copy engine is implemented and tested; **no real order is placed.** `server/mt5-copy.mjs` `DRY_RUN=true`, `ENABLE_LIVE_TRADING=false`: it stores per-user settings, computes each follower's lot, keeps a simulated position book, copies SL/TP modifications and closes. `mql5/CopyTradeBridge.mq5` **not compiled/live-tested**; `OnTimer` still has no `OrderSend`/`PositionModify`. Real automatic `MT5` copy-trading requires audited live EA + own infrastructure + broker + explicit user consent.

Run `npm run smoke:mt5` — 24 checks against a real relay process on an ephemeral port (dry-run).

## Why own server

No `MetaAPI`, `MetaQuotes` third-party per-account subscription. Use **own Windows VPS**, `MetaTrader 5 Terminal`, **MQL5 Expert Advisor**, own relay. `MT5` official local API (`MQL5` `CTrade`, `OrderSend`, `PositionModify`, `SymbolInfo`, `OrderCalcProfit`) or `MetaTrader5` Python bridge. `MetaAPI` not used. Per-user `MT5 account` doesn't need third-party payment.

## Minimal run

```bash
MT5_WEBHOOK_SECRET=... DRY_RUN=true ENABLE_LIVE_TRADING=false MAX_LOT=0.1 MAX_RISK_PERCENT=1 PORT=8791 npm run server:mt5
```

**MT5:** `Tools → Options → Expert Advisors` `Allow WebRequest`, `WebServerUrl`, `WebRequest` URL allowlist, `WebSecret`. Attach `CopyTradeBridge.mq5` to each trader and copy-user terminal. `TraderId`, `UserId`, `EnableLiveTrading=false`, `DryRun=true`, `RequireManualConfirm=true`, `MaxLot`, `MaxRiskPercent`, `MaxSlippage`, `MaxSpread`. 

**Relay endpoints** all `X-MT5-Secret`:
- `GET /api/mt5/health` — `dryRun`, `live`, `maxLot`, `maxRiskPercent`
- `GET /api/mt5/stats` — event/fill/skip hisoblagichlari
- `POST /api/mt5/events` — `{ queued, decisions[] }`; `decisions` har follower uchun `filled`, `pending`, yoki `skipped` sababi
- `GET /api/mt5/orders/:userId` — simulyatsiya qilingan pozitsiyalar (`open`, `pending`, `closed`, `rejected`)
- `POST /api/mt5/confirm/:userId` `{ eventId, approve }` — manual rejimni tasdiqlash/rad etish
- `GET /api/mt5/queue/:userId`, `POST /api/mt5/ack/:userId` `{eventIds}`
- `GET/PUT /api/mt5/settings/:userId`

**User settings** `mode auto|manual`, `riskMode lot|balancePercent`, `lot`, `riskPercent`, `maxLot`, `minLot`, `lotStep`, `contractSize`, `leverage`, `maxSlippage`, `maxSpread`, `maxOpen`, `copySlTp`, `killSwitch`, `requireManualConfirm`, `allowedSymbols`, `symbolFilter`. Safety clamp `MAX_LOT`, `MAX_RISK_PERCENT` (server env).

**Lot hisobi** `balancePercent`: `riskMoney = balance * riskPercent / 100`, `riskPerLot = |openPrice - sl| * contractSize`, keyin `lotStep` ga yaxlitlab `minLot..maxLot` orasida kesiladi. `contractSize`: forex `100000`, `XAU` `100`, `XAG` `5000`, `BTC/ETH` `1`; aniq qiymat EA `SymbolInfo` dan kelishi kerak. `SL` yo‘q bo‘lsa `balancePercent` rejimi `skipped: no_sl` (himoya). `maxOpen` dan oshsa `skipped: max_open`, spread `maxSpread` dan katta bo‘lsa `skipped: spread`.

**Manual rejim:** `requireManualConfirm=true` bo‘lsa order `pending` bo‘lib turadi, `POST /api/mt5/confirm` dan keyin `open` bo‘ladi va navbatga tushadi. **Auto rejim** hozir faqat simulyatsiya qiladi; EA order yubormaydi.

**Muhim:** `orders`/`settings`/`queue` xotirada (process restartda yo‘qoladi). Produksiya uchun Postgres yoki fayl persistensiyasi kerak.

## Event schema

`eventId`, `traderId`, `userId`, `tradeId`, `positionId`, `orderTicket`, `dealTicket`, `magic`, `accountLogin`, `brokerServer`, `symbol`, `side`, `lot`, `openTime`, `openPrice`, `currentPrice`, `sl`, `tp`, `expectedPrice`, `targetPrice`, `modifiedTime`, `closeTime`, `closePrice`, `balance`, `equity`, `currency`, `leverage`, `minLot`, `lotStep`, `maxLot`, `point`, `digits`, `spread`, `slippage`, `margin`, `profit`, `commission`, `swap`, `source`, `type`.

`type`: `opened`, `modified`, `sl_modified`, `tp_modified`, `sl_tp_modified`, `closed`. Any `modified` repeats **SL/TP** and `opened` price/time + `currentPrice` + `expectedPrice`, `modifiedTime`. `tradeId` = `positionId`. `stopLoss`/`takeProfit` aliases can be added.

## Required live-mode safeguards before `ENABLE_LIVE_TRADING=true`

`DRY_RUN=false`, `REQUIRE_MANUAL_CONFIRM=false`, user `mode=auto`, `killSwitch=false`, `requireManualConfirm=false`, allowed symbols, `MAX_LOT`, `MAX_RISK_PERCENT`, `MAX_SLIPPAGE`, `MAX_SPREAD`, balance/equity, `account` check, `trade context`, `OrderCalcProfit`, `SymbolInfo`, `MarketBook`/tick, `ORDER_TYPE`, `DEALING`, `max positions`, `margin`, `stop level`, no duplicates, `order_check`, `OrderSend`, `TRADE_RETCODE`, `POSITION`, `SL/TP`, `modified` retry, `reconcile`, kill-switch, `Demo first`, legal/risk. **`expectedPrice`** `SL`/`TP`/target; **`modifiedTime`**. **Per-user `riskPercent` + `lot` + buttons/input.** **Seconds** `OnTimer(1)`, own relay, no guarantee. 

**`manual` mode** receives event and waits for `confirm`. **`auto` mode** is simulated end-to-end (lot, SL/TP, close) but the live `OrderSend` is still missing in the EA.
