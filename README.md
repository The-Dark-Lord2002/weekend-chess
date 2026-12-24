# Weekend Chess League ♟

[Play on GitHub Pages](https://the-dark-lord2002.github.io/weekend-chess/) · Same-device chess with local saves. The full league features below require the server. Build the static version from `client` with `npm ci` and `npm run build -- --mode pages --base ./`.

Create **private chess leagues with your friends** and compete every weekend. Real-time multiplayer chess, automatic round-robin scheduling, live standings with real tie-breaks, and a crowned champion at the end of each season.

![stack](https://img.shields.io/badge/React_18-Vite-61dafb) ![stack](https://img.shields.io/badge/Node_20-Express-339933) ![stack](https://img.shields.io/badge/Socket.IO-realtime-010101) ![stack](https://img.shields.io/badge/Prisma-PostgreSQL/Supabase-5a67d8)

## Features

- **Private leagues (2–16 players)** with unique join codes and invitation links
- **Automatic weekend scheduling** — Berger-table round-robin, Friday/Saturday/Sunday match days, configurable time & timezone, balanced colours, byes for odd player counts
- **Real-time multiplayer chess** (Socket.IO + chess.js) — server-authoritative moves and clocks, drag & drop + click-to-move, legal-move highlighting, castling, en passant, promotion, threefold repetition, fifty-move rule, insufficient material
- **Time controls**: Bullet 1+0, Blitz 3+2 / 5+0, Rapid 10+0 / 15+10, Classical 30+0, custom, or unlimited
- **Chess clocks enforced on the server** — flagging works even if a player disconnects
- **Reconnection** — refresh the browser or restart the server; the game resumes from persisted moves and clocks
- **Live standings**: points → head-to-head → wins → Sonneborn-Berger, gold/silver/bronze medals, recent form
- **Ratings** (Elo), streaks, achievements, rating-history chart, championships
- **Reschedule requests** (player-to-player with approval) and admin reschedule/forfeit
- **Match replay, PGN download, spectator mode, in-game chat**
- **In-app notifications** (invites, schedules, results, draw offers…) + optional SMTP email
- **Light/dark mode**, fully responsive, purple & deep-navy design
- **Security**: JWT auth, bcrypt hashing, zod input validation, rate limiting, strict CORS, role-based league admin rights, transactions against duplicate results

## Quick start (no database needed)

The server ships with a drop-in **in-memory repository** — identical interface to the Prisma one — so you can run and test everything locally without Postgres. Data resets on server restart. Set `DATABASE_URL` to switch to PostgreSQL/Supabase with zero code changes.

```bash
# 1. install
npm install            # root tooling
npm run install:all    # server + client deps

# 2. run (two terminals or one command)
npm run dev            # server :4000 + client :5173

# 3. seed the demo league (8 players, password chessclub123)
npm --prefix server run db:seed
```

Open **http://localhost:5173** and log in as `boss@demo.wcl` / `chessclub123` (league admin), or any demo player: `magnus@demo.wcl`, `queenh@demo.wcl`, `knight@demo.wcl`, `bishop@demo.wcl`, `rook@demo.wcl`, `pawn@demo.wcl`, `castle@demo.wcl`.

> If your first seed run hits the auth rate limiter, restart the server with `RATE_LIMIT_AUTH_MAX=100` (dev only).

## Run the tests

```bash
npm --prefix server test
```

18 tests: scheduler (round-robin correctness, byes, colour balance, double round-robin), standings & tie-breaks, Elo, PGN, plus two full **end-to-end multiplayer flows** that boot the real server and play live games through two Socket.IO clients — including illegal-move rejection, draw offers, resignation, reconnection and standings updates.

## Production (Supabase + Prisma)

```bash
cd server
cp .env.example .env          # fill DATABASE_URL + JWT_SECRET
npx prisma migrate deploy     # apply migrations
npm run dev                   # or deploy to Render/Railway
```

Then start a season from the league page (admin → “Start Season”) — the schedule generates automatically.

## Repository layout

```
weekend-chess-league/
├── client/          React 18 + Vite + Tailwind + react-chessboard
├── server/          Express + Socket.IO + Prisma (or in-memory repo)
│   ├── prisma/      schema, migrations, seed
│   └── tests/       unit + E2E multiplayer tests
├── shared/          constants shared by client & server
├── docs/            DEPLOYMENT.md, API_DOCUMENTATION.md, DATABASE.md
└── .github/         CI workflows
```

## Docs

- [DEPLOYMENT.md](docs/DEPLOYMENT.md) — full step-by-step: GitHub → Supabase → Render/Railway → Vercel/GitHub Pages, HTTPS, custom domains, backups
- [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — every REST endpoint + socket event
- [DATABASE.md](docs/DATABASE.md) — schema, relationships, indexes, transactions
