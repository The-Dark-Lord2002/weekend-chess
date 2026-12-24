import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKey } from "../src/online.js";
import { createApp } from "../server/app.js";
import { api } from "../server/api.js";
import { standings, schedule } from "../src/league.js";
import { launch, progress } from "../server/tournaments.js";
import {
  timeControl,
  presets,
  swissMax,
  groupPlan,
  isDone,
} from "../src/competition.js";

async function club(options = {}) {
  const { db } = createApp({ file: ":memory:" });
  const n = options.mode === "duel" ? 2 : options.capacity || 4;
  const seats = new Map(),
    tokens = Array.from({ length: n }, generateKey);
  let code,
    now = 1700000000000;
  async function send(i, type, extra = {}) {
    const token = tokens[typeof i === "string" ? seats.get(i) : i];
    const r = await api(
      db,
      { type, token, code, game: 1, ply: 0, ...extra },
      now,
    );
    return r;
  }
  const host = await send(0, "create", {
    league: "Club",
    name: "Host",
    ...options,
  });
  assert.ok(host.league, host.error);
  code = host.league.code;
  seats.set(host.player, 0);
  await Promise.all(
    tokens.slice(1).map(async (_, i) => {
      const joined = await send(i + 1, "join", { name: "Player " + (i + 2) });
      assert.ok(joined.league, joined.error);
      seats.set(joined.player, i + 1);
    }),
  );
  const res =
    options.mode === "duel"
      ? await send(0, "resume")
      : await send(0, "start", { start: "2027-01-01" });
  assert.ok(res.league, res.error);
  const state = async () => (await send(0, "resume")).league;
  return {
    send,
    l: res.league,
    state,
    advance: (ms) => {
      now += ms;
    },
  };
}

test("all clock presets and server limits", () => {
  for (const [label, ...list] of presets)
    for (const [time, s, i] of list) {
      const c = timeControl({ time });
      assert.equal(c.base, s * 1000);
      assert.equal(c.inc, i * 1000);
      assert.equal(c.label, label);
    }
  assert.equal(timeControl({ time: "off" }), null);
  assert.throws(() => timeControl({ time: "fake" }));
  assert.throws(() =>
    timeControl({ time: "custom", minutes: -1, increment: 0 }),
  );
  assert.throws(() =>
    timeControl({ time: "custom", minutes: 1, increment: 9999 }),
  );
  assert.equal(
    timeControl({ time: "custom", minutes: 7, increment: 11 }).inc,
    11000,
  );
});
test("timed duel: simultaneous readiness, real elapsed time, increments, decline, flag and fresh rematch", async () => {
  const { send, advance, state } = await club({
    mode: "duel",
    color: "white",
    time: "3+2",
  });
  const move = { from: "e2", to: "e4" };
  assert.ok((await send(0, "move", move)).error);
  await send(0, "ready");
  advance(121000);
  assert.equal((await state()).games[0].ready, undefined);
  await Promise.all([send(0, "ready"), send(1, "ready")]);
  assert.ok((await send(0, "move", move)).error);
  advance(14000);
  assert.ok((await send(0, "move", { from: "e2", to: "e5" })).error);
  const res = await send(0, "move", move);
  assert.equal(res.league.games[0].clock.white, 172000);
  advance(90000);
  await send(1, "offer", { ply: 1 });
  await send(0, "decline", { ply: 1 });
  advance(89999);
  assert.ok(!(await state()).games[0].result);
  advance(1);
  const late = await send(1, "move", { ply: 1, from: "e7", to: "e5" });
  assert.equal(late.league.games[0].result, "1–0");
  assert.equal(late.league.games[0].clock.black, 0);
  assert.equal(late.league.games[0].moves.length, 1);
  await send(1, "rematch");
  const newGame = await send(0, "acceptRematch");
  assert.equal(newGame.league.control.inc, 2000);
  assert.equal(newGame.league.games[1].clock, undefined);
});
test("daily time is reset on each move and persists off screen", async () => {
  const { send, advance, state } = await club({
    mode: "duel",
    color: "white",
    time: "1 day",
  });
  await send(0, "ready");
  await send(1, "ready");
  advance(80000000);
  await send(0, "move", { from: "d2", to: "d4" });
  advance(80000000);
  await send(1, "move", { from: "d7", to: "d5", ply: 1 });
  advance(80000000);
  assert.ok(!(await state()).games[0].result);
  advance(6500000);
  assert.equal((await state()).games[0].result, "0–1");
});
test("30-player Swiss: concurrent registration, 15 boards, 90 games, all scores and standings", async () => {
  const { send, state, l, advance } = await club({
    capacity: 30,
    format: "swiss",
    rounds: 6,
    time: "5+3",
    scoring: "chess",
  });
  assert.equal(l.games.length, 15);
  const pairs = new Set();
  for (let round = 1; round <= 6; round++) {
    const games = (await state()).games.filter((g) => g.round === round);
    assert.equal(games.length, 15);
    assert.equal(new Set(games.flatMap((g) => [g.white, g.black])).size, 30);
    for (const g of games) pairs.add([g.white, g.black].sort().join(":"));
    if (round === 1) {
      const readies = await Promise.all(
        games.flatMap((g) =>
          [g.white, g.black].map((id) => send(id, "ready", { game: g.id })),
        ),
      );
      for (const r of readies) assert.ok(r.league, r.error);
      advance(5000);
      await Promise.all(
        games.map(async (g) => {
          const r = await send(g.white, "move", {
            game: g.id,
            from: "e2",
            to: "e4",
          });
          assert.ok(r.league, r.error);
        }),
      );
      assert.ok(
        (await state()).games.every(
          (g) => g.moves.length === 1 && g.clock.white === 302000,
        ),
      );
    }
    await Promise.all(
      games.map(async (g) => {
        const r = await send(g.black, "resign", {
          game: g.id,
          ply: round === 1 ? 1 : 0,
        });
        assert.ok(r.league, r.error);
      }),
    );
  }
  assert.equal(pairs.size, 90);
  const final = await state();
  assert.ok(isDone(final));
  assert.equal(
    standings(final).reduce((s, r) => s + r.points, 0),
    90,
  );
  assert.ok(standings(final).every((p) => p.w + p.l === 6));
});
test("Swiss odd fields have non-repeating byes and no duplicate opponents", () => {
  for (let n = 4; n <= 32; n++) {
    const l = {
      players: Array.from({ length: n }, (_, i) => ({ id: String(i) })),
      format: "swiss",
      rounds: swissMax(n),
      games: [],
      byes: [],
    };
    launch(l, 0);
    for (let round = 1; round <= l.rounds; round++) {
      for (const g of l.games.filter((g) => !g.result))
        g.result = ["1–0", "0–1", "½–½"][g.id % 3];
      progress(l);
    }
    assert.equal(
      new Set(l.games.map((g) => [g.white, g.black].sort().join(","))).size,
      l.rounds * Math.floor(n / 2),
    );
    assert.equal(new Set(l.byes.map((b) => b.id)).size, (n % 2) * l.rounds);
  }
});
test("30-player knockout: byes, draw replay with colors reversed, no-show and final", async () => {
  const { send, state, l } = await club({ capacity: 30, format: "knockout" });
  assert.equal(l.playoffs[0].automatic.length, 2);
  const g = l.games[0];
  assert.ok((await send(1, "forfeit", { absent: "white" })).error);
  await send(g.white, "offer");
  await send(g.black, "accept");
  let event = await state();
  assert.equal(event.games.at(-1).black, g.white);
  assert.equal(event.games.at(-1).replayOf, 1);
  for (let i = 0; i < 5; i++) {
    for (const match of event.games.filter((m) => !m.result)) {
      const r = await send(0, "forfeit", { absent: "black", game: match.id });
      assert.ok(r.league, r.error);
    }
    event = await state();
  }
  assert.equal(event.champion, event.games.at(-1).white);
  assert.equal(event.games.length, 30);
});
test("8–32 players: group play, qualification, playoffs and champion", () => {
  for (let n = 8; n <= 32; n++) {
    const l = {
      players: Array.from({ length: n }, (_, i) => ({ id: String(i) })),
      games: [],
      format: "groups",
    };
    launch(l, 0);
    const { spots } = groupPlan(n);
    for (const g of l.games) g.result = "1–0";
    progress(l);
    assert.equal(new Set(l.qualified).size, spots);
    for (let i = 0; i < Math.log2(spots); i++) {
      for (const g of l.games.filter((g) => !g.result)) g.result = "0–1";
      progress(l);
    }
    assert.equal(l.champion, l.games.at(-1).black);
    if (n === 30) assert.equal(l.games.length, 67);
  }
});
test("arena match queue, multiple games, unscored unfinished game and close", async () => {
  const { send, advance, state } = await club({
    format: "arena",
    duration: 15,
    time: "3+2",
  });
  await send(0, "queue");
  await send(1, "queue");
  assert.ok((await send(0, "queue")).error);
  advance(4001);
  await send(0, "resign");
  await send(2, "queue");
  await send(3, "queue");
  advance(880000);
  await send(0, "queue");
  await send(1, "queue");
  advance(20000);
  const l = await state();
  assert.ok(l.closed && isDone(l));
  assert.equal(l.games[1].reason, "Time expired");
  assert.ok(l.games[2].void);
  assert.equal(
    standings(l).reduce((s, r) => s + r.w, 0),
    2,
  );
  assert.ok((await send(1, "queue")).error);
});
test("full double round-robin for 32 players", () => {
  const games = schedule(
    Array.from({ length: 32 }, (_, i) => ({ id: String(i) })),
    true,
  );
  assert.equal(games.length, 992);
  assert.equal(new Set(games.map((g) => g.white + ":" + g.black)).size, 992);
});
test("delta synchronization sends updated boards until a result requires new standings", async () => {
  const { l, send } = await club();
  const rev = l.fullRev;
  for (const g of l.games.slice(0, 2)) {
    const r = await send(g.white, "move", {
      from: "e2",
      to: "e4",
      game: g.id,
      rev,
      delta: true,
    });
    assert.equal(r.league, undefined);
    assert.equal(r.boards.length, g.id);
  }
  const next = await send(0, "resume", { rev, delta: true });
  assert.equal(next.boards.length, 2);
  assert.ok(next.boards.every((g) => g.moves[0] === "e4"));
  const last = await send(l.games[0].black, "resign", { ply: 1 });
  assert.ok(last.league);
  assert.ok((await send(0, "resume", { rev: next.rev, delta: true })).league);
});
test("early start requires host confirmation and adjusts Swiss rounds to actual attendance", async () => {
  const { db } = createApp({ file: ":memory:" });
  const host = generateKey();
  const {
    league: { code },
  } = await api(db, {
    type: "create",
    token: host,
    league: "Test",
    name: "A",
    capacity: 30,
    format: "swiss",
  });
  for (const name of ["B", "C", "D", "E"])
    await api(db, { type: "join", code, name, token: generateKey() });
  const start = {
    type: "start",
    start: "2027-01-02",
    token: host,
    code,
    early: true,
  };
  assert.ok((await api(db, { ...start, expected: 4 })).error);
  const r = await api(db, { ...start, expected: 5 });
  assert.equal(r.league.capacity, 5);
  assert.equal(r.league.rounds, 2);
  assert.ok(
    (await api(db, { type: "join", code, token: generateKey(), name: "F" }))
      .error,
  );
});
