# Real MT5 ulash — aniq tartib

Hozir repo holati: **order yuborilmaydi.** `server/mt5-copy.mjs` `DRY_RUN=true`, `ENABLE_LIVE_TRADING=false`; `mql5/CopyTradeBridge.mq5` kompilyatsiya qilinmagan va terminalga ulanmagan. Quyidagi qadamlar **sizning Windows VPS / kompyuteringizda** bajariladi, chunki MT5 terminal faqat Windows'da ishlaydi.

## 0. Nima qayerda qoladi

| Narsa | Qayerda | Repo/chat |
| --- | --- | --- |
| MT5 account paroli | faqat terminal `File → Login` | **hech qachon** |
| `MT5_WEBHOOK_SECRET` | relay env + EA `WebSecret` | yo'q (`.set` vaqtinchalik) |
| `accountLogin`, `server` | app `Broker ulash` + `.set` | maxfiy emas |
| Broker order API | MQL5 EA ichida | yo'q |

## Windows: 2 ta faylni bosish

**Tayyor to'plam:** <https://liderfx-copytrade.netlify.app/liderfx-mt5-windows.zip> — yuklab oling, `C:\LiderFX` ga chiqaring. Ichida hamma fayl bor; Node.js bo'lmasa `1-RELAY.bat` o'zi o'rnatishga urinadi (Windows ruxsat so'raydi). Repo kerak emas.

1. `windows\start-relay.bat` — **ikki marta bosing**. Birinchi marta secret yaratiladi (`%LOCALAPPDATA%\LiderFX\relay.env`) va qora oynada manzil + secret chiqadi. Oynani **yopmang**.
2. `windows\setup-ea.bat` — EA ni `MQL5\Experts\LiderFX` ga ko'chiradi, preset yozadi, kompilyatsiya qiladi. Savolda `trader` yoki `copier` yozing.

`setup-ea.bat` secretni `relay.env` dan o'zi o'qiydi, qo'lda yozish shart emas.

## 1. Relay (server)

```bash
MT5_WEBHOOK_SECRET=<kuchli-secret> \
DRY_RUN=true ENABLE_LIVE_TRADING=false \
NOTIFICATION_SILENT=true PORT=8791 \
npm run server:mt5
```

Tekshirish:

```bash
curl -H "X-MT5-Secret: <secret>" http://127.0.0.1:8791/api/mt5/health
# {"ok":true,"dryRun":true,"live":false,...}
```

VPS'dan tashqaridan ishlatish uchun relay'ni HTTPS bilan oching (Render/nginx + domen). `localhost` manzilini boshqa mashinadagi terminal ko'rmaydi.

## 2. MT5 terminal login

1. `File → Login` → broker `server`, `login`, parol. **Parolni appga yozmang.**
2. `Tools → Options → Server` → `AutoTrading` yoqilgan.
3. `Tools → Options → Expert Advisors` → `Allow WebRequest for listed URL` → relay URL qo'shing.

## 3. EA o'rnatish (skript bilan)

Repo ichida PowerShell:

```powershell
.\scripts\mt5-vps-setup.ps1 -RelayUrl "https://relay.example.com" -WebSecret "<secret>" -Role trader
.\scripts\mt5-vps-setup.ps1 -RelayUrl "https://relay.example.com" -WebSecret "<secret>" -Role copier -UserId 755196318
```

Skript: EA ni `MQL5\Experts\LiderFX` ga ko'chiradi, `MQL5\Presets\CopyTradeBridge.<role>.set` yozadi, `metaeditor64.exe` topsa kompilyatsiya qiladi.

Qo'lda: MetaEditor → `CopyTradeBridge.mq5` → F7 → terminal → Navigator → EA → chart → Inputs → `Load` → preset.

## 4. Sinov tartibi

1. **Demo account**, `DryRun=true`, `RequireManualConfirm=true`, `MaxLot=0.01`.
2. Treyder terminalida bitta kichik trade oching → relay logida `opened` event → `GET /api/mt5/queue/<userId>` da ko'rinishi.
3. `modified` (SL/TP o'zgartirish) va `closed` eventlari ham kelishini tekshiring.
4. Copy terminalida EA ni `DryRun=false` + `EnableLiveTrading=true` qilib, `MaxLot` va `MaxRiskPercent` bilan cheklang.
5. Faqat shundan keyin real account, eng kichik lot, `killSwitch` qo'l ostida.

## 5. Hali yozilmagan (live uchun majburiy)

- `OnTimer` ichida haqiqiy `OrderSend` / `PositionModify` mantiqi (hozir ataylab yo'q).
- `order_check`, `OrderCalcProfit`, margin/stop-level, slippage/spread guard, `TRADE_RETCODE` tekshiruvi.
- Duplicate himoyasi va reconcile (relay queue ↔ terminal positions).
- Per-user lot: `riskMode=lot|balancePercent`, `lot`, `riskPercent`, `minLot`, `maxLot`, `lotStep` — relayda bor, EA'da hisoblash yozilishi kerak.
- `killSwitch` ni terminal tomonida ham tekshirish.

Bular yozilmaguncha `ENABLE_LIVE_TRADING=true` qilish **hech narsa qilmaydi**: EA order yubormaydi.
