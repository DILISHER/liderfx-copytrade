# Bepul backend hosting — Render Free

Maqsad: mavjud Netlify frontend va serverlarini tegmasdan, backendni alohida bepul servis qilish. Pullik reja kerak emas; keyin haqiqiy natijalardan keyin pullik server/disk/DB'ga o'tiladi.

## Nima qo'shildi

- `render.yaml` — `Render Free`, `plan: free`, `npm install`, `npm run server`.
- Frontend Netlify o'zgarmaydi; backend alohida URL.
- `CORS_ORIGIN=https://liderfx-copytrade.netlify.app`.
- `SESSION_SECRET` va `BOT_TOKEN` Render dashboard'da **secret**, repo'da yo'q.
- Free `DATABASE_PATH=/tmp/copytrade.sqlite`; free disk persistent emas. Demo state sinov uchun, production DB keyin.

## Qo'lda ulash (kerakli minimal)

1. Render'da bepul account; **New + → Blueprint** yoki **Web Service**.
2. `render.yaml` li repo/papkani ulang. Agar repo bo'lmasa, **New + → Web Service → Public Git** yoki local upload; hozir `git` repo emas.
3. Env:
   - `SESSION_SECRET` = `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` chiqqan tasodifiy qiymat (bir marta, keyin saqlanmaydi)
   - `BOT_TOKEN` = BotFather @LiderFX_bot tokeni
   - `CORS_ORIGIN` = `https://liderfx-copytrade.netlify.app`
   - `DATABASE_PATH` = `/tmp/copytrade.sqlite`
   - `NODE_VERSION` = `22`, `PORT` = `10000`
4. Deploy. Backend URL `https://...onrender.com`, health `GET /api/health`.
5. Netlify frontend env `VITE_API_BASE=https://...onrender.com`, keyin redeploy frontend. Backend yangi origin `CORS_ORIGIN` bilan.
6. `src/backend.ts` `loginWithTelegram` + `backendGetState` + `backendPutState`; `initData` real testi keyin backend URL bilan.
   - **Hozir `App` demo rejimda `localStorage` bilan ishlaydi.** `VITE_API_BASE` faqat `src/backend.ts` funksiyalari uchun; `loginWithTelegram(initData)` chaqirilmaguncha va `/api/state` sync qo'shilmaguncha frontend ma'lumotni backendga yubormaydi.

## Bepul cheklovlar (halol)

- Free web service uxlab qolishi/cold start.
- Persistent disk free emas; `/tmp` restartda tozalanadi.
- SQLite alohida process uchun; free instance bitta; DB production uchun Postgres/ Supabase keyin.
- Real pul/birja order API hali qo'shilmagan.

## Hozirgi holat

`render.yaml` tayyor; haqiqiy Render deploy hali qilinmagan (Render token/account berilmagan). Loyiha, Netlify, bot va local backend holati o'zgartirilmadi.
