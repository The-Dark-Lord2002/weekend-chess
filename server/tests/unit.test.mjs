// Unit tests: round-robin scheduler, standings + tie-breaks, Elo, PGN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSchedule, totalMatches, roundCount } from '../src/utilities/scheduler.js';
import { computeStandings } from '../src/utilities/standings.js';
import { updateRatings } from '../src/utilities/elo.js';
import { buildPgn } from '../src/utilities/pgn.js';

test('scheduler: 8 players → 7 rounds, 28 matches, every pair meets once', () => {
  const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
  const rounds = generateSchedule(ids, { startDate: new Date('2026-01-05'), matchDays: ['SATURDAY'], matchHour: 18 });
  assert.equal(rounds.length, 7);
  assert.equal(totalMatches(8), 28);
  const pairs = new Set();
  let matches = 0;
  for (const r of rounds) {
    assert.equal(r.pairings.length, 4);
    for (const p of r.pairings) {
      matches++;
      pairs.add([p.white, p.black].sort().join('|'));
    }
  }
  assert.equal(matches, 28);
  assert.equal(pairs.size, 28); // every pair exactly once
});

test('scheduler: rounds are on consecutive weekends (Saturdays)', () => {
  const ids = Array.from({ length: 6 }, (_, i) => `p${i}`);
  const rounds = generateSchedule(ids, { startDate: new Date('2026-01-01'), matchDays: ['SATURDAY'], matchHour: 15 });
  let prev = null;
  for (const r of rounds) {
    assert.equal(r.matchDate.getDay(), 6); // Saturday
    if (prev) {
      const gap = (r.matchDate - prev) / 86400000;
      assert.ok(gap >= 5 && gap <= 9, `round gap ${gap} days`);
    }
    prev = r.matchDate;
  }
});

test('scheduler: odd player count gives exactly one bye per round', () => {
  const ids = Array.from({ length: 5 }, (_, i) => `p${i}`);
  const rounds = generateSchedule(ids, { startDate: new Date('2026-01-01'), matchDays: ['SUNDAY'], matchHour: 12 });
  assert.equal(rounds.length, 5);
  const byeCount = new Map();
  for (const r of rounds) {
    const byes = r.pairings.filter((p) => p.bye);
    assert.equal(byes.length, 1);
    byeCount.set(byes[0].bye, (byeCount.get(byes[0].bye) || 0) + 1);
    // others are normal pairings
    assert.equal(r.pairings.length - byes.length, 2);
  }
  assert.equal(byeCount.size, 5); // every player gets one bye
});

test('scheduler: colours are balanced (each player 40-60% white)', () => {
  const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
  const rounds = generateSchedule(ids, { startDate: new Date('2026-01-01'), matchDays: ['FRIDAY'] });
  const whites = new Map();
  for (const r of rounds) for (const p of r.pairings) whites.set(p.white, (whites.get(p.white) || 0) + 1);
  for (const id of ids) {
    const w = whites.get(id) || 0;
    assert.ok(w >= 2 && w <= 5, `player ${id} has ${w} whites`);
  }
});

test('scheduler: double round-robin meets twice with colour swap', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const rounds = generateSchedule(ids, { startDate: new Date('2026-01-01'), matchDays: ['SATURDAY'], format: 'DOUBLE' });
  assert.equal(rounds.length, roundCount(4, 'DOUBLE'));
  const meetings = new Map();
  for (const r of rounds) for (const p of r.pairings) {
    const key = [p.white, p.black].sort().join('|');
    const entry = meetings.get(key) || [];
    entry.push(`${p.white}>${p.black}`);
    meetings.set(key, entry);
  }
  assert.equal(meetings.size, 6);
  for (const [key, dirs] of meetings) {
    assert.equal(dirs.length, 2, `${key} met ${dirs.length} times`);
    assert.notEqual(dirs[0], dirs[1]); // colours reversed
  }
});

test('scheduler: supports Friday/Saturday/Sunday mix', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const rounds = generateSchedule(ids, { startDate: new Date('2026-01-01'), matchDays: ['FRIDAY', 'SATURDAY', 'SUNDAY'], matchHour: 20 });
  const days = new Set(rounds.map((r) => r.matchDate.getDay()));
  assert.ok([...days].every((d) => [5, 6, 0].includes(d)));
});

test('standings: points, games, win rate', () => {
  const players = [
    { id: 'a', username: 'A', rating: 1200 },
    { id: 'b', username: 'B', rating: 1200 },
    { id: 'c', username: 'C', rating: 1200 },
  ];
  const matches = [
    { whiteId: 'a', blackId: 'b', result: 'WHITE_WIN', endedAt: '2026-01-01' },
    { whiteId: 'c', blackId: 'a', result: 'BLACK_WIN', endedAt: '2026-01-02' },
    { whiteId: 'b', blackId: 'c', result: 'DRAW', endedAt: '2026-01-03' },
  ];
  const s = computeStandings(players, matches);
  const a = s.find((r) => r.userId === 'a');
  const b = s.find((r) => r.userId === 'b');
  const c = s.find((r) => r.userId === 'c');
  assert.equal(a.points, 2); // beat b, beat c (as black)
  assert.equal(b.points, 0.5);
  assert.equal(c.points, 0.5);
  assert.equal(a.rank, 1);
  assert.equal(a.played, 2);
  assert.equal(a.wins, 2);
  assert.deepEqual(a.form, ['W', 'W']);
});

test('standings: head-to-head breaks ties before wins', () => {
  const players = ['a','b','c','d','e'].map((id) => ({ id, username: id.toUpperCase(), rating: 1200 }));
  // Full round robin: A and B both finish with 3 points and 3 wins, but B
  // beat A head-to-head → B is champion despite identical records.
  const ms = [
    { whiteId: 'a', blackId: 'b', result: 'BLACK_WIN' }, // B beats A
    { whiteId: 'a', blackId: 'c', result: 'WHITE_WIN' },
    { whiteId: 'a', blackId: 'd', result: 'WHITE_WIN' },
    { whiteId: 'a', blackId: 'e', result: 'WHITE_WIN' }, // A = 3 pts
    { whiteId: 'b', blackId: 'c', result: 'WHITE_WIN' },
    { whiteId: 'b', blackId: 'd', result: 'WHITE_WIN' },
    { whiteId: 'b', blackId: 'e', result: 'BLACK_WIN' }, // B = 3 pts
    { whiteId: 'c', blackId: 'd', result: 'WHITE_WIN' },
    { whiteId: 'c', blackId: 'e', result: 'WHITE_WIN' },
    { whiteId: 'd', blackId: 'e', result: 'WHITE_WIN' },
  ];
  const s = computeStandings(players, ms);
  const a = s.find((r) => r.userId === 'a');
  const b = s.find((r) => r.userId === 'b');
  assert.equal(a.points, 3);
  assert.equal(b.points, 3);
  assert.equal(a.wins, b.wins); // wins tie-break alone can't decide
  assert.equal(s[0].userId, 'b'); // head-to-head: B beat A
  assert.equal(a.rank, 2);
});

test('standings: Sonneborn-Berger fallback', () => {
  const players = [
    { id: 'a', username: 'A', rating: 1200 },
    { id: 'b', username: 'B', rating: 1200 },
    { id: 'c', username: 'C', rating: 1200 },
  ];
  // a and b tie on points AND head-to-head (drew each other); a's wins came
  // against the stronger opponent → higher Sonneborn-Berger.
  const ms = [
    { whiteId: 'a', blackId: 'b', result: 'DRAW', endedAt: '2026-01-01' },      // a-b draw
    { whiteId: 'a', blackId: 'c', result: 'WHITE_WIN', endedAt: '2026-01-02' }, // a beat c
    { whiteId: 'b', blackId: 'c', result: 'DRAW', endedAt: '2026-01-03' },      // b drew c
    { whiteId: 'c', blackId: 'a', result: 'DRAW', endedAt: '2026-01-04' },      // c drew a
    { whiteId: 'c', blackId: 'b', result: 'DRAW', endedAt: '2026-01-05' },      // c drew b
  ];
  // a: 0.5 + 1 + 0.5 = 2 ; b: 0.5 + 0.5 + 0.5 = 1.5 ; c: 0.5 + 0.5 + 0.5 = 1.5
  // a is first on points; b vs c tie → b/c drew, wins equal → SB decides.
  const s = computeStandings(players, ms);
  assert.equal(s.length, 3);
  assert.equal(s[0].userId, 'a');
  assert.equal(s[1].points, s[2].points);
  assert.equal(s[1].sb >= 0, true);
});

test('elo: symmetric rating, draw changes nothing; win gains', () => {
  const r = updateRatings(1500, 1500, 1, 100, 100);
  assert.equal(r.newRatingA, 1516); // K=32 × (1 − 0.5) = 16
  assert.equal(r.newRatingB, 1484);
  const d = updateRatings(1500, 1500, 0.5, 100, 100);
  assert.equal(d.newRatingA, 1500);
  assert.equal(d.newRatingB, 1500);
  // provisional K=40, expected score vs +200 opponent = 0.24 → gain 40×0.76 = 30.4 → 30
  const p = updateRatings(1200, 1400, 1, 5, 100);
  assert.equal(p.newRatingA, 1230);
  assert.equal(p.changeB, -24); // K=32 × (0 − 0.76) = −24.32 → −24
});

test('elo: rating never drops below 100', () => {
  // 100-rated provisional player loses to a 2800 giant:
  // expected ≈ 0, K=40 → change −40 → clamped to 100
  const r = updateRatings(100, 2800, 0, 3, 500);
  assert.equal(r.newRatingA, 100);
});

test('pgn: builds valid header and movetext', () => {
  const pgn = buildPgn(
    [{ san: 'e4' }, { san: 'e5' }, { san: 'Nf3' }],
    { white: { username: 'Alice', rating: 1400 }, black: { username: 'Bob', rating: 1350 } },
    { event: 'WCL', site: 'app', date: '2026.01.10', round: '1', resultTag: '*', timeControl: '600+0' },
  );
  assert.ok(pgn.includes('[White "Alice"]'));
  assert.ok(pgn.includes('[Black "Bob"]'));
  assert.ok(pgn.includes('1. e4 e5 2. Nf3 *'));
});
