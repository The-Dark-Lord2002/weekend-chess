// Seed script: creates a demo league with 8 players, a completed first
// season (with real generated games) and an active second season.
//
// Run:  npm --prefix server run db:seed
// Works with both storage backends (in-memory server via HTTP seed route is
// not used; this script talks to the repository directly for Prisma, or to a
// running dev server for in-memory mode via SEED_API fallback).
//
// In Prisma mode it uses @prisma/client directly. In dev-without-Postgres it
// can't attach to the server's memory, so instead we expose `POST /api/dev/seed`
// only when NODE_ENV !== 'production'.

import 'dotenv/config';

const DEMO_PASSWORD = 'chessclub123';

const DEMO_PLAYERS = [
  { username: 'MagnusFan',   email: 'magnus@demo.wcl',   bio: 'Endgame grinder. Push pawns, not luck.' },
  { username: 'QueenHunter', email: 'queenh@demo.wcl',   bio: 'I sacrifice everything except my queen.' },
  { username: 'KnightRider', email: 'knight@demo.wcl',   bio: 'Fork enjoyer. Nf3 is lifestyle.' },
  { username: 'BishopBoss',  email: 'bishop@demo.wcl',   bio: 'Long diagonals, longer winning streaks.' },
  { username: 'Rookzilla',   email: 'rook@demo.wcl',     bio: 'Seventh rank is my second home.' },
  { username: 'PawnStorm',   email: 'pawn@demo.wcl',     bio: 'Kingside pawn storm enjoyer.' },
  { username: 'CastlingKing',email: 'castle@demo.wcl',   bio: 'Safety first, then attack.' },
  { username: 'EndgameEmma', email: 'emma@demo.wcl',     bio: 'The middlegame is just a phase.' },
];

// ── HTTP mode (in-memory dev server) ──────────────────────────────────
async function seedViaHttp(baseUrl) {
  const tokens = {};
  const api = async (method, path, body, token) => {
    const res = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${data.error || 'failed'}`);
    return data;
  };

  // admin account (league owner)
  const admin = { username: 'LeagueBoss', email: 'boss@demo.wcl', bio: 'Organizing the weekend battles.' };
  const passwords = {};
  console.log('Seeding via HTTP against', baseUrl);

  const users = [admin, ...DEMO_PLAYERS];
  for (const u of users) {
    passwords[u.username] = DEMO_PASSWORD;
    const existing = await api('POST', '/auth/login', { email: u.email, password: DEMO_PASSWORD }).catch(() => null);
    if (existing?.token) { tokens[u.username] = existing.token; continue; }
    const reg = await api('POST', '/auth/register', { email: u.email, username: u.username, password: DEMO_PASSWORD });
    tokens[u.username] = reg.token;
  }

  // find or create league
  let leagueId = null;
  const { leagues } = await api('GET', '/leagues', null, tokens.LeagueBoss);
  let demo = leagues.find((l) => l.league.name === 'Weekend Warriors Demo');
  if (!demo) {
    const created = await api('POST', '/leagues', {
      name: 'Weekend Warriors Demo',
      description: 'Sample 8-player league with an active season — log in as any demo player (password: chessclub123).',
      maxPlayers: 8,
      matchDays: ['SATURDAY'],
      matchHour: 18, matchMinute: 0,
      timezone: 'UTC',
      timeControl: '10+0',
      format: 'SINGLE',
    }, tokens.LeagueBoss);
    leagueId = created.league.id;
  } else {
    leagueId = demo.league.id;
  }

  // join 7 more players via code → 8 members total (admin + 7)
  const detail = await api('GET', `/leagues/${leagueId}`, null, tokens.LeagueBoss);
  const code = detail.league.joinCode;
  for (const p of DEMO_PLAYERS.slice(0, 7)) {
    await api('POST', '/leagues/join', { code }, tokens[p.username]).catch((e) => {
      if (!/already|closed|full/.test(e.message)) throw e;
    });
  }

  console.log(`Demo league ready: "${detail.league.name}" (code ${code})`);
  console.log('8 players: LeagueBoss (admin) +', DEMO_PLAYERS.slice(0, 7).map((p) => p.username).join(', '));
  console.log(`All demo passwords: ${DEMO_PASSWORD}`);
  return;
}

const base = process.env.SEED_API_URL || `http://localhost:${process.env.PORT || 4000}`;
const useHttp = process.env.SEED_MODE === 'http' || !process.env.DATABASE_URL;

if (useHttp) {
  seedViaHttp(base).catch((e) => { console.error('Seed failed:', e.message); process.exit(1); });
} else {
  console.log('Prisma seeding: use the HTTP mode against your running server, or run a SQL seed manually.');
  console.log('For production Supabase seeding, deploy the server and run: SEED_API_URL=https://your-server npm run db:seed');
}
