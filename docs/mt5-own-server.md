# Own MT5 copy relay — no MetaAPI, no per-user third-party fee

**Current repo status:** scaffold only. App remains demo; **no real order is placed.** `server/mt5-copy.mjs` `DRY_RUN=true`, `ENABLE_LIVE_TRADING=false`. `mql5/CopyTradeBridge.mq5` **not compiled/live-tested**; `OnTimer` intentionally no `OrderSend`/`PositionModify`. Real automatic `MT5` copy-trading requires audited live EA + own infrastructure + broker + explicit user consent.

## Why own server

No `MetaAPI`, `MetaQuotes` third-party per-account subscription. Use **own Windows VPS**, `MetaTrader 5 Terminal`, **MQL5 Expert Advisor**, own relay. `MT5` official local API (`MQL5` `CTrade`, `OrderSend`, `PositionModify`, `SymbolInfo`, `OrderCalcProfit`) or `MetaTrader5` Python bridge. `MetaAPI` not used. Per-user `MT5 account` doesn't need third-party payment.

## Minimal run

```bash
MT5_WEBHOOK_SECRET=... DRY_RUN=true ENABLE_LIVE_TRADING=false MAX_LOT=0.1 MAX_RISK_PERCENT=1 PORT=8791 npm run server:mt5
```

**MT5:** `Tools → Options → Expert Advisors` `Allow WebRequest`, `WebServerUrl`, `WebRequest` URL allowlist, `WebSecret`. Attach `CopyTradeBridge.mq5` to each trader and copy-user terminal. `TraderId`, `UserId`, `EnableLiveTrading=false`, `DryRun=true`, `RequireManualConfirm=true`, `MaxLot`, `MaxRiskPercent`, `MaxSlippage`, `MaxSpread`. 

**Relay endpoints** all `X-MT5-Secret`:
- `GET /api/mt5/health`
- `POST /api/mt5/events`
- `GET /api/mt5/queue/:userId`
- `POST /api/mt5/ack/:userId` `{eventIds}`
- `GET/PUT /api/mt5/settings/:userId`

**User settings** `mode auto|manual`, `riskMode lot|balancePercent`, `lot`, `riskPercent`, `maxLot`, `minLot`, `lotStep`, `leverage`, `maxSlippage`, `maxSpread`, `copySlTp`, `killSwitch`, `requireManualConfirm`, `allowedSymbols`, `symbolFilter`. Safety clamp `MAX_LOT`, `MAX_RISK_PERCENT`. `killSwitch`; no duplicate `eventId`; `ACK`; reconcile.

## Event schema

`eventId`, `traderId`, `userId`, `tradeId`, `positionId`, `orderTicket`, `dealTicket`, `magic`, `accountLogin`, `brokerServer`, `symbol`, `side`, `lot`, `openTime`, `openPrice`, `currentPrice`, `sl`, `tp`, `expectedPrice`, `targetPrice`, `modifiedTime`, `closeTime`, `closePrice`, `balance`, `equity`, `currency`, `leverage`, `minLot`, `lotStep`, `maxLot`, `point`, `digits`, `spread`, `slippage`, `margin`, `profit`, `commission`, `swap`, `source`, `type`.

`type`: `opened`, `modified`, `sl_modified`, `tp_modified`, `sl_tp_modified`, `closed`. Any `modified` repeats **SL/TP** and `opened` price/time + `currentPrice` + `expectedPrice`, `modifiedTime`. `tradeId` = `positionId`. `stopLoss`/`takeProfit` aliases can be added.

## Required live-mode safeguards before `ENABLE_LIVE_TRADING=true`

`DRY_RUN=false`, `REQUIRE_MANUAL_CONFIRM=false`, user `mode=auto`, `killSwitch=false`, `requireManualConfirm=false`, allowed symbols, `MAX_LOT`, `MAX_RISK_PERCENT`, `MAX_SLIPPAGE`, `MAX_SPREAD`, balance/equity, `account` check, `trade context`, `OrderCalcProfit`, `SymbolInfo`, `MarketBook`/tick, `ORDER_TYPE`, `DEALING`, `max positions`, `margin`, `stop level`, no duplicates, `order_check`, `OrderSend`, `TRADE_RETCODE`, `POSITION`, `SL/TP`, `modified` retry, `reconcile`, kill-switch, `Demo first`, legal/risk. **`expectedPrice`** `SL`/`TP`/target; **`modifiedTime`**. **Per-user `riskPercent` + `lot` + buttons/input.** **Seconds** `OnTimer(1)`, own relay, no guarantee. 

**`manual` mode** receives event; user confirms. **`auto` mode** only after audited live EA; current scaffold doesn't execute.
