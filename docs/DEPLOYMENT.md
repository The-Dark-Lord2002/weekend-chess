# Deployment Guide — Weekend Chess League

Free/low-cost stack: **GitHub** (code) + **Supabase** (PostgreSQL) + **Render** (backend) + **Vercel** (frontend).

## 1. Install dependencies
```bash
git clone <your-fork-url> weekend-chess-league
cd weekend-chess-league
npm run install:all
```

## 2. Environment variables
```bash
cp server/.env.example server/.env
```
Fill in (see file comments): `JWT_SECRET` (long random string), `DATABASE_URL` (step 3), `CLIENT_URL` (step 8), `CORS_ORIGINS`.
**Never commit `.env`.** All secrets live on the server only; the client only needs `VITE_API_URL` / `VITE_WS_URL`.

## 3. Create the Supabase database
1. supabase.com → New project (free tier: 500 MB — plenty for a friends league).
2. Project Settings → Database → Connection string → URI, choose the **Connection pooling** (port 6543) URI.
3. Set it as `DATABASE_URL` in `server/.env`.

## 4. Run migrations
```bash
cd server
npx prisma migrate deploy
```
Creates all 15 models, indexes and constraints (see DATABASE.md).

## 5. Run locally
```bash
npm run dev            # from repo root; server :4000, client :5173
npm --prefix server run db:seed   # optional demo league (8 players)
```
No Postgres yet? Leave `DATABASE_URL` empty — the server uses its in-memory repository (resets on restart) and everything still works.

## 6. Create the GitHub repository
```bash
git init && git add . && git commit -m "Weekend Chess League"
gh repo create weekend-chess-league --public --source=. --push
# or: create the repo on github.com, then
git remote add origin git@github.com:<you>/weekend-chess-league.git
git push -u origin main
```

## 7. Push updates
```bash
git add . && git commit -m "..." && git push
```

## 8. Deploy the frontend (Vercel — recommended)
GitHub Pages only serves static files, and this app needs the Node backend for WebSockets, so **Vercel** is the simplest option:
1. vercel.com → Add New → Project → import the GitHub repo.
2. Root Directory: `client`. Framework preset: Vite. Build `npm run build`, output `dist`.
3. Environment variable: `VITE_API_URL=https://<your-render-app>.onrender.com/api` and `VITE_WS_URL=https://<your-render-app>.onrender.com`.
4. Deploy. Every `git push` redeploys automatically.

## 9. Deploy the backend (Render)
1. render.com → New → Web Service → connect the repo.
2. Root Directory: `server`. Build: `npm install && npx prisma migrate deploy`. Start: `npm start`.
3. Environment: `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_URL=https://<your-app>.vercel.app`, `CORS_ORIGINS=https://<your-app>.vercel.app`.
4. Free tier note: services sleep after 15 min idle — first request takes ~30 s to wake. For a weekend league this is fine; upgrade ($7/mo) for instant wake.

## 10. Configure WebSocket connections
Nothing extra: Socket.IO upgrades HTTP→WS on the same origin. Render terminates TLS and forwards `wss://`. The client uses `VITE_WS_URL` (step 8). If you proxy through a custom domain, ensure the proxy forwards `Upgrade`/`Connection` headers.

## 11. Connect frontend ↔ backend
- Client calls `VITE_API_URL` (REST) and `VITE_WS_URL` (sockets).
- Server accepts only origins listed in `CORS_ORIGINS` — set it to your Vercel URL.

## 12. Custom domain
- Vercel: Settings → Domains → add `chess.yourdomain.com` → follow the CNAME instructions.
- Render: Settings → Custom domains → add `api.chess.yourdomain.com`.

## 13. HTTPS
Automatic on both Vercel and Render (Let's Encrypt). Custom domains get certificates automatically. Never serve the app over plain HTTP.

## 14. Automatic updates
Both platforms deploy on push to `main` (CI also runs tests via `.github/workflows/ci.yml`). For a staging branch, add a second Vercel/Render service pointed at it.

## 15. Back up the database
- Supabase dashboard → Database → Backups: daily automated on paid plans; on the free plan use `pg_dump`:
```bash
pg_dump "$DATABASE_URL" --no-owner --no-privileges > backup-$(date +%F).sql
```
- Restore: `psql "$DATABASE_URL" < backup-YYYY-MM-DD.sql`.

## Costs summary
| Service | Free tier | Paid |
|---|---|---|
| Supabase | 500 MB DB, 50k MAU | $25/mo |
| Render | 750 h/mo (sleeps after 15 min idle) | $7/mo |
| Vercel | Hobby (personal) | $20/mo |
| GitHub Pages (alternative frontend) | static only — works, but no server-side proxy | — |

A friends league fits entirely in the free tiers.
