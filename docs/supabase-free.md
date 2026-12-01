# Supabase Free Postgres

Pullik **hozir yo'q**; Supabase Free limitlar. Render Free `/tmp` reset emas. Real pullik DB keyin siz ruxsat bersangiz.

## 1. Supabase
1. Free project, region.
2. **SQL Editor** → `server/migrations/001_persistent_state.sql` → **Run**.
3. `app_state`, `users`. 
4. Database password; connection string. `Settings → Database` **pooler** (`6543`) yoki direct (`5432`).

## 2. Render env
- `DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres`
- secret; repo'ga yozmang. 
- SSL Supabase; `PGSSLMODE=disable` faqat local. 
- `DATABASE_PATH` bo'lsa ham `DATABASE_URL` bo'lsa Postgres ustun. 
- `DATABASE_URL` bo'lmasa `node:sqlite` `DATABASE_PATH` fallback.

## 3. Verify
```bash
npm run release-check
BOT_TOKEN=... npm run smoke:render   # synthetic; server BOT_TOKEN bilan
npm run smoke:render:real            # real initData secret card
```
`DATABASE_URL` bilan alohida local smoke; **Postgres hozir no-url bilan sinovsiz**. 
Real pul/birja order yo'q.
