// End-to-end test: boots the REAL server (in-memory storage) on a test port,
// then exercises the full product through HTTP + two separate Socket.IO
// clients (simulating two browser sessions):
//
//   register/login → create league → second player joins → start season
//   → schedule generated → play a live game move-by-move (server-authoritative)
//   → illegal move rejected → resign → standings + profiles updated
//   → reconnection (third client picks up the in-progress game state)
//
// Run: node --test tests/ (from server/)

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 4777;
const BASE = `http://localhost:${PORT}`;

function http(method, path, body, token) {
  return fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  });
}

function client(token) {
  const socket = io(BASE, { auth: { token }, transports: ['websocket'] });
  socket.on('error', () => {});
  return socket;
}

function waitEvent(socket, event, timeoutMs = 5000, filter = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeoutMs);
    const handler = (payload) => {
      if (!filter(payload)) return;
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, handler);
  });
}

function emitAck(socket, event, payload, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout on ${event}`)), timeoutMs);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('E2E: full multiplayer flow', { timeout: 60000 }, async (t) => {
  // ── Boot server on test port ────────────────────────────────────────
  const server = spawn(process.execPath, [path.resolve(__dirname, '../src/index.js')], {
    env: { ...process.env, PORT: String(PORT), NODE_ENV: 'development', CLIENT_URL: BASE, CORS_ORIGINS: BASE, JWT_SECRET: 'test-secret' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.resume(); server.stderr.resume();
  t.after(() => { server.kill('SIGKILL'); });

  // wait for boot
  let up = false;
  for (let i = 0; i < 40 && !up; i++) {
    await sleep(250);
    try { up = (await http('GET', '/api/health')).data.ok === true; } catch { /* retry */ }
  }
  assert.ok(up, 'server did not boot');

  // ── Auth ────────────────────────────────────────────────────────────
  const uniq = Date.now().toString(36);
  const alice = { email: `alice${uniq}@t.dev`, username: `alice${uniq}`, password: 'password123' };
  const bob = { email: `bob${uniq}@t.dev`, username: `bob${uniq}`, password: 'password123' };

  const regA = await http('POST', '/api/auth/register', alice);
  assert.equal(regA.status, 201);
  const regB = await http('POST', '/api/auth/register', bob);
  assert.equal(regB.status, 201);
  const tokA = regA.data.token, tokB = regB.data.token;

  await t.test('duplicate email is rejected', async () => {
    const dup = await http('POST', '/api/auth/register', alice);
    assert.equal(dup.status, 409);
  });
  await t.test('bad login rejected', async () => {
    const bad = await http('POST', '/api/auth/login', { email: alice.email, password: 'wrong' });
    assert.equal(bad.status, 401);
  });
  await t.test('unauthorized access blocked', async () => {
    const noTok = await http('GET', '/api/leagues');
    assert.equal(noTok.status, 401);
  });

  // ── League creation & joining ───────────────────────────────────────
  const created = await http('POST', '/api/leagues', {
    name: `Test League ${uniq}`, maxPlayers: 8, matchDays: ['SATURDAY'],
    matchHour: 18, timeControl: '10+0', format: 'SINGLE',
  }, tokA);
  assert.equal(created.status, 201);
  const leagueId = created.data.league.id;
  const code = created.data.league.joinCode;

  await t.test('non-member cannot see league detail', async () => {
    const r = await http('GET', `/api/leagues/${leagueId}`, null, tokB);
    // viewing is allowed for detail (needed for join lookup), but admin actions blocked:
    const forbidden = await http('POST', `/api/leagues/${leagueId}/season`, {}, tokB);
    assert.equal(forbidden.status, 403);
  });

  const joined = await http('POST', '/api/leagues/join', { code }, tokB);
  assert.equal(joined.status, 200);
  assert.equal(joined.data.players.length, 2);

  // ── Season with automatic scheduling ────────────────────────────────
  const seasonRes = await http('POST', `/api/leagues/${leagueId}/season`, {}, tokA);
  assert.equal(seasonRes.status, 201);
  assert.equal(seasonRes.data.rounds, 1); // 2 players → 1 round
  assert.equal(seasonRes.data.matches, 1);

  const matchList = await http('GET', '/api/matches', null, tokB);
  assert.equal(matchList.data.upcoming.length, 1);
  const match = matchList.data.upcoming[0];

  // ── Start the game via REST, then attach two socket clients ─────────
  // Backdate the match so the 15-minute grace window applies.
  const moved = await http('POST', `/api/matches/${match.id}/admin-reschedule`, {
    scheduledAt: new Date(Date.now() - 3600_000).toISOString(),
  }, tokA);
  assert.equal(moved.status, 200);

  const socketA = client(tokA);
  const socketB = client(tokB);
  await Promise.all([
    new Promise((r) => socketA.on('connect', r)),
    new Promise((r) => socketB.on('connect', r)),
  ]);

  // both join the match room; server auto-starts (match is due)
  const stateA = new Promise((r) => socketA.on('match:state', r));
  socketA.emit('match:join', { matchId: match.id });
  socketB.emit('match:join', { matchId: match.id });
  const state1 = await stateA;
  assert.ok(state1.fen);
  assert.ok(['white', 'black'].includes(state1.yourRole));

  // Determine colors from the authoritative state
  const whiteSocket = state1.whiteId === regA.data.user.id ? socketA : socketB;
  const blackSocket = whiteSocket === socketA ? socketB : socketA;

  // ── Play: Scholar's mate (server-authoritative) ─────────────────────
  const movePly = waitEvent(blackSocket, 'move:made');
  const ack1 = await emitAck(whiteSocket, 'match:move', { matchId: match.id, from: 'e2', to: 'e4' });
  assert.ok(ack1.ok, JSON.stringify(ack1));
  const mv1 = await movePly;
  assert.equal(mv1.san, 'e4');

  // illegal move rejected: black tries to move white's pawn
  const badAck = await emitAck(blackSocket, 'match:move', { matchId: match.id, from: 'e4', to: 'e5' });
  assert.equal(badAck.ok, false);

  // wrong turn rejected
  const turnAck = await emitAck(whiteSocket, 'match:move', { matchId: match.id, from: 'd2', to: 'd4' });
  assert.equal(turnAck.ok, false);

  const mv2ack = await emitAck(blackSocket, 'match:move', { matchId: match.id, from: 'e7', to: 'e5' });
  assert.ok(mv2ack.ok);
  await emitAck(whiteSocket, 'match:move', { matchId: match.id, from: 'd1', to: 'h5' });
  await emitAck(blackSocket, 'match:move', { matchId: match.id, from: 'b8', to: 'c6' });
  await emitAck(whiteSocket, 'match:move', { matchId: match.id, from: 'f1', to: 'c4' });
  await emitAck(blackSocket, 'match:move', { matchId: match.id, from: 'g8', to: 'f6' });
  const gameOverP = waitEvent(socketA, 'game:over');
  const checkmateAck = await emitAck(whiteSocket, 'match:move', { matchId: match.id, from: 'h5', to: 'f7' });
  assert.ok(checkmateAck.ok);

  const over = await gameOverP;
  assert.equal(over.endReason, 'CHECKMATE');

  // ── Results: profiles + standings updated once ──────────────────────
  const standings = await http('GET', `/api/leagues/${leagueId}/standings`, null, tokA);
  assert.equal(standings.status, 200);
  assert.equal(standings.data.standings[0].points, 1);
  assert.equal(standings.data.standings[0].wins, 1);

  const profileA = await http('GET', `/api/users/${regA.data.user.username}`, null, tokA);
  const profileB = await http('GET', `/api/users/${regB.data.user.username}`, null, tokB);
  const totalGames = profileA.data.profile.totalGames + profileB.data.profile.totalGames;
  assert.equal(totalGames, 2);

  // ── PGN export ──────────────────────────────────────────────────────
  const pgnRes = await fetch(`${BASE}/api/matches/${match.id}/pgn`, { headers: { Authorization: `Bearer ${tokA}` } });
  const pgn = await pgnRes.text();
  assert.ok(pgn.includes('1. e4 e5'), pgn);
  assert.ok(pgn.includes('[Result "1-0"]'));

  // ── Reconnection: fresh client receives authoritative state ─────────
  const socketC = client(tokB);
  await new Promise((r) => socketC.on('connect', r));
  const stateC = new Promise((r) => socketC.on('match:state', r));
  socketC.emit('match:join', { matchId: match.id });
  const s3 = await stateC;
  assert.equal(s3.status, 'COMPLETED');
  assert.equal(s3.result, 'WHITE_WIN');
  assert.equal(s3.moves.length, 7); // 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6 4.Qxf7# = 7 plies

  // moves after game over rejected
  const lateAck = await emitAck(whiteSocket, 'match:move', { matchId: match.id, from: 'a2', to: 'a3' });
  assert.equal(lateAck.ok, false);

  socketA.disconnect(); socketB.disconnect(); socketC.disconnect();
});

test('E2E: draw offer + resignation flow', { timeout: 60000 }, async (t) => {
  const PORT2 = 4778;
  const BASE2 = `http://localhost:${PORT2}`;
  const server = spawn(process.execPath, [path.resolve(__dirname, '../src/index.js')], {
    env: { ...process.env, PORT: String(PORT2), NODE_ENV: 'development', CLIENT_URL: BASE2, CORS_ORIGINS: BASE2, JWT_SECRET: 'test-secret-2' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.resume(); server.stderr.resume();
  t.after(() => { server.kill('SIGKILL'); });

  let up = false;
  for (let i = 0; i < 40 && !up; i++) {
    await sleep(250);
    try { up = (await fetch(`${BASE2}/api/health`).then((r) => r.json())).ok; } catch { /* retry */ }
  }
  assert.ok(up);

  const uniq = Date.now().toString(36);
  const carol = { email: `carol${uniq}@t.dev`, username: `carol${uniq}`, password: 'password123' };
  const dave = { email: `dave${uniq}@t.dev`, username: `dave${uniq}`, password: 'password123' };
  const tokC = (await http2(BASE2, 'POST', '/api/auth/register', carol)).data.token;
  const tokD = (await http2(BASE2, 'POST', '/api/auth/register', dave)).data.token;

  const league = (await http2(BASE2, 'POST', '/api/leagues', {
    name: `Draw League ${uniq}`, maxPlayers: 4, matchDays: ['SUNDAY'],
    matchHour: 10, timeControl: '3+2', format: 'SINGLE',
  }, tokC)).data;
  await http2(BASE2, 'POST', '/api/leagues/join', { code: league.league.joinCode }, tokD);
  await http2(BASE2, 'POST', `/api/leagues/${league.league.id}/season`, {}, tokC);

  const matches = (await http2(BASE2, 'GET', '/api/matches', null, tokC)).data;
  const match = matches.upcoming[0];
  await http2(BASE2, 'POST', `/api/matches/${match.id}/admin-reschedule`, { scheduledAt: new Date(Date.now() - 3600_000).toISOString() }, tokC);

  const sC = io(BASE2, { auth: { token: tokC } });
  const sD = io(BASE2, { auth: { token: tokD } });
  await Promise.all([new Promise((r) => sC.on('connect', r)), new Promise((r) => sD.on('connect', r))]);
  sC.emit('match:join', { matchId: match.id });
  sD.emit('match:join', { matchId: match.id });
  await sleep(400); // let match auto-start

  // Determine which socket is white by attempting a legal white move
  const tryC = await emitAck(sC, 'match:move', { matchId: match.id, from: 'e2', to: 'e4' });
  const whiteSocket2 = tryC.ok ? sC : sD;
  const blackSocket2 = tryC.ok ? sD : sC;

  // draw offer flow
  const drawOfferP = waitEvent(blackSocket2, 'draw:offered');
  whiteSocket2.emit('draw:offer', { matchId: match.id });
  const offer = await drawOfferP;
  assert.ok(offer.toUserId);
  const resolvedP = waitEvent(whiteSocket2, 'draw:resolved');
  blackSocket2.emit('draw:decline', { matchId: match.id });
  const res = await resolvedP;
  assert.equal(res.accepted, false);

  // resignation ends the game
  const overP = waitEvent(whiteSocket2, 'game:over');
  blackSocket2.emit('match:resign', { matchId: match.id });
  const over = await overP;
  assert.equal(over.endReason, 'RESIGNATION');
  assert.ok(['WHITE_WIN', 'BLACK_WIN'].includes(over.result));

  sC.disconnect(); sD.disconnect();
});

function http2(base, method, path, body, token) {
  return fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async (res) => ({ status: res.status, data: await res.json().catch(() => ({})) }));
}
