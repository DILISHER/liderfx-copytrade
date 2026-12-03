# Broker ulash — trader + user profile

**Status:** UI + localStorage `ct_broker_user_v1` / `ct_broker_trader_v1`, own MT5 relay scaffold. **No real order**, `DRY_RUN=true`, `ENABLE_LIVE_TRADING=false`. `verificationStatus=pending`. `connected=true` local UI, not broker KYC. 

**No secret/password/investor/master password** in frontend. `MT5_WEBHOOK_SECRET`, broker secrets, `SESSION_SECRET`, `BOT_TOKEN`, `DATABASE_URL` server env only. No `MetaAPI`, no per-user third-party payment. 

**UI `Menyu`:**
- `Registration`: `ordinary copy-trader` / `trader`, `Basic information`, `KYC`, `2FA`, `External accounts`, `Broker ulash`.
- `Account & security`: `Basic information`, `External accounts`, `Broker ulash · user profile`, `Broker ulash · treyder profile`, `Google authenticator`, `Logged in device`, `KYC`.
- `TraderDetail`: `role`, `age`, `tradingSince`, `propCompanies`, `signalType`, `traderLevel`, `brokerAccounts`, `verified`.
- `Trader` profile and `copy-trader` profile share `BrokerSection`. 

**Broker fields:** `id`, `brokerName`, `brokerType mt5/forex/crypto/prop`, `accountLogin`, `server`, `accountType demo/live/prop`, `currency`, `leverage`, `balance`, `equity`, `readOnly`, `connected`, `verificationStatus unverified/pending/verified`, `connectionMode manual/mt5-webrequest/own-bridge`, `lastSync`, `notes`. `accountLogin`/`server` **not secret**, but server-side production should validate.

**Own MT5 relay:** `npm run server:mt5`, `MT5_WEBHOOK_SECRET`, `DRY_RUN=true`, `ENABLE_LIVE_TRADING=false`, `MAX_LOT`, `MAX_RISK_PERCENT`, `MAX_SLIPPAGE`, `MAX_SPREAD`, `killSwitch`, `requireManualConfirm`, `mode auto/manual`, `riskMode lot/balancePercent`, `lot`, `riskPercent`. `server/mt5-copy.mjs` + `mql5/CopyTradeBridge.mq5`. `PUT /api/mt5/settings/:userId`. `mql5` no live `OrderSend`/`PositionModify` yet. 

**MT5 terminal:** `Tools → Options → Expert Advisors`, `Allow WebRequest`, own relay URL allowlist, attach EA. `MT5 account` secret not frontend. 

**Before real broker / live:** `DRY_RUN=false`, `ENABLE_LIVE_TRADING=true`, `REQUIRE_MANUAL_CONFIRM=false`, user consent, KYC, account verify, `readOnly=false`, broker account sync, risk, legal, small live test, `order_check`, `TRADE_RETCODE`, `killSwitch`, reconcile, audit logs. `readOnly` currently recommended `true`. 
