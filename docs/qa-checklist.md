# QA checklist — free mode

Run:
```bash
npm run release-check
```

Manual browser smoke (`scripts/smoke.mjs`, Playwright paketi orqali yoki `tools.playwright`):
- `npm run dev` → `http://localhost:5173`
- Marketplace, Baskets, Squads
- Basket copy → amount → portfolio
- Notifications + settings
- Leaderboard, Profile
- Trader detail: DNA + What-if + read-only market
- AI Risk Guardian modal
- No console `pageerror`; 502 market data appni buzmaydi
- `+24%` grafik chap→ong past→tepa
- Powered by Netlify hidden

Telegram smoke:
- `npm run verify:initdata` or `npm run smoke:render` (`BOT_TOKEN`; secret card)
- Real `initData`; `initDataUnsafe` ishonchsiz
- Bot menu `CopyTrade ni ochish`, `https://liderfx-copytrade.netlify.app`
- `VITE_API_BASE=https://liderfx-copytrade-backend.onrender.com`
- `CORS_ORIGIN=https://liderfx-copytrade.netlify.app`
- `/api/health`, `/api/auth/telegram`, `/api/state`, `/api/notify`, `/api/market`, `/api/market/forex/EUR-USD`, `/api/market/forex/XAU-USD`
- `localStorage` fallback; backend xato appni buzmaydi

Read-only cheklovlar:
- Binance/Bybit `502` possible; OKX/Forex known good in smoke
- `XAU` current `changePct24h=0`, `volume24h=null`
- Real pul/birja **order yo'q**
