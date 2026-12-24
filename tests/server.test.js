import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app.js";
import { generateKey } from "../src/online.js";
import { standings, schedule } from "../src/league.js";

test("four seats, simultaneous games, six results, sole champion and restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weekend-"));
  const file = join(dir, "league.db");
  let app, base;
  async function boot() {
    app = createApp({ file });
    await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
    base = "http://127.0.0.1:" + app.server.address().port + "/api/league";
  }
  await boot();
  t.after(async () => {
    await app.close();
    rmSync(dir, { recursive: true });
  });
  const tokens = Array.from({ length: 5 }, generateKey);
  let code;
  const send = async (i, type, extra = {}) => {
    const data = await (
      await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, token: tokens[i], type, ...extra }),
      })
    ).json();
    assert.ok(!tokens.some((token) => JSON.stringify(data).includes(token)));
    assert.ok(!data.league?.keys);
    return data;
  };
  const host = await send(0, "create", { name: "Alex", league: "Saturday" });
  code = host.league.code;
  const start = { start: "2026-12-25" };
  assert.ok((await send(0, "start", start)).error);
  assert.ok((await send(1, "join", { name: "Alex" })).error);
  const seats = [
    host,
    ...(await Promise.all(
      ["Robin", "Lee", "Ali"].map((name, i) => send(i + 1, "join", { name })),
    )),
  ];
  assert.ok((await send(4, "join", { name: "Eve" })).error);
  assert.ok((await send(4, "resume")).error);
  assert.ok((await send(2, "start", start)).error);
  const { league } = await send(0, "start", start);
  assert.equal(league.games.length, 6);
  assert.equal(league.games.at(-1).round, 3);
  assert.ok((await send(0, "start", start)).error);
  const seat = (id) => seats.findIndex((s) => s.player === id);
  const first = league.games[0];
  const move = (g, i, m) =>
    send(seat(i % 2 ? g.black : g.white), "move", {
      game: g.id,
      ply: i,
      from: m.slice(0, 2),
      to: m.slice(2),
    });
  assert.ok(
    (
      await send(seat(first.black), "move", {
        game: 1,
        ply: 0,
        from: "e2",
        to: "e4",
      })
    ).error,
  );
  const spectator = seats.findIndex(
    (s) => ![first.white, first.black].includes(s.player),
  );
  assert.ok((await send(spectator, "resign", { game: 1, ply: 0 })).error);
  await Promise.all(
    league.games.slice(0, 2).map(async (g) => {
      for (const [i, m] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
        const res = await move(g, i, m);
        assert.ok(res.league, res.error);
      }
    }),
  );
  const halfway = await send(0, "resume");
  assert.equal(
    halfway.league.games.filter((g) => g.reason === "Checkmate").length,
    2,
  );
  assert.ok(!("league" in (await send(0, "resume", { rev: halfway.rev }))));
  const winner = first.black;
  for (const g of league.games.slice(2)) {
    const info = { game: g.id, ply: 0 };
    if ([g.white, g.black].includes(winner)) {
      const loser = winner === g.white ? g.black : g.white;
      assert.ok((await send(seat(loser), "resign", info)).league);
    } else {
      assert.ok((await send(seat(g.white), "offer", info)).league);
      assert.ok((await send(seat(g.black), "accept", info)).league);
    }
  }
  await app.close();
  await boot();
  for (let i = 0; i < 4; i++) {
    const final = await send(i, "resume");
    assert.equal(final.player, seats[i].player);
    const table = standings(final.league);
    assert.equal(table[0].id, winner);
    assert.equal(table[0].points, 9);
    assert.ok(table[1].rank > 1);
    assert.ok(table.every((r) => r.w + r.d + r.l === 3));
  }
});
test("home and away swaps colors and unresolved ties share first", () => {
  const players = ["A", "B", "C", "D"].map((id) => ({ id, name: id }));
  const games = schedule(players, true);
  assert.equal(games.length, 12);
  for (const g of games) {
    assert.ok(
      games.some((other) => other.white === g.black && other.black === g.white),
    );
    g.result = "½–½";
  }
  assert.ok(
    standings({ players, games }).every((r) => r.rank === 1 && r.points === 6),
  );
});

test("duel auto-starts, locks the pair and alternates colors by mutual agreement", async () => {
  const { db } = createApp({ file: ":memory:" });
  const { api } = await import("../server/api.js");
  const token = generateKey(),
    friend = generateKey(),
    other = generateKey();
  const host = await api(db, {
    type: "create",
    mode: "duel",
    name: "A",
    color: "black",
    token,
  });
  const { code } = host.league;
  const send = (key, type, msg = {}) =>
    api(db, { code, token: key, type, game: 1, ply: 0, ...msg });
  assert.equal(host.league.games.length, 0);
  assert.ok((await send(token, "start")).error);
  const guest = await send(friend, "join", { name: "B" });
  const g = guest.league.games[0];
  assert.equal(g.white, guest.player);
  assert.equal(g.black, host.player);
  assert.ok((await send(other, "join", { name: "C" })).error);
  assert.ok((await send(token, "rematch")).error);
  assert.equal((await send(token, "resign")).league.games[0].result, "1–0");
  assert.equal((await send(friend, "rematch")).league.rematch, guest.player);
  assert.ok((await send(friend, "acceptRematch")).error);
  assert.ok((await send(token, "cancelRematch")).error);
  assert.ok(!(await send(token, "declineRematch")).league.rematch);
  await send(token, "rematch");
  const second = await send(friend, "acceptRematch");
  assert.equal(second.league.games[1].white, host.player);
  assert.equal(second.league.games[1].black, guest.player);
  assert.equal(second.league.games[0].reason, "Resignation");
  assert.equal(second.league.games[1].moves.length, 0);
  assert.ok((await send(friend, "acceptRematch")).error);
});
