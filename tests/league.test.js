import test from "node:test";
import assert from "node:assert/strict";
import {
  schedule,
  standings,
  replay,
  updateGame,
  demoLeague,
} from "../src/league.js";

test("2–16 seats: unique pairings, byes, round capacity, balanced colors", () => {
  for (let n = 2; n <= 16; n++) {
    const players = Array.from({ length: n }, (_, i) => ({ id: String(i) }));
    const games = schedule(players);
    assert.equal(games.length, (n * (n - 1)) / 2);
    assert.equal(
      new Set(games.map((g) => [g.white, g.black].sort().join("/"))).size,
      games.length,
    );
    assert.equal(games.at(-1).round, n % 2 ? n : n - 1);
    for (const { id } of players) {
      const own = games.filter((g) => g.white === id || g.black === id);
      assert.equal(own.length, n - 1);
      assert.equal(new Set(own.map((g) => g.round)).size, n - 1);
      assert.ok(
        Math.abs(own.filter((g) => g.white === id).length - (n - 1) / 2) <= 0.5,
      );
    }
  }
});
test("demo history replays, including castling", () => {
  const { games } = demoLeague();
  for (const g of games)
    assert.equal(replay(g.moves).isCheckmate(), !!g.result);
  assert.equal(replay(games[3].moves).get("g1").type, "k");
});
function game() {
  return schedule([{ id: "A" }, { id: "B" }])[0];
}
function play(g, from, to, promotion) {
  updateGame(g, g.moves.length % 2 ? "B" : "A", {
    type: "move",
    ply: g.moves.length,
    from,
    to,
    promotion,
  });
}
test("illegal moves, a stale board, wrong seat and premature acceptance are rejected", () => {
  const g = game();
  assert.throws(() => play(g, "e2", "e5"), /Illegal/);
  assert.throws(() => updateGame(g, "B", { type: "move", ply: 0 }), /turn/);
  assert.throws(
    () => updateGame(g, "C", { type: "resign", ply: 0 }),
    /watching/,
  );
  assert.throws(() => updateGame(g, "A", { type: "accept", ply: 0 }), /offer/);
  play(g, "e2", "e4");
  assert.throws(
    () => updateGame(g, "B", { type: "move", from: "a7", to: "a6", ply: 0 }),
    /changed/,
  );
});
test("en passant and promotion", () => {
  const g = game();
  for (const m of ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"])
    play(g, m.slice(0, 2), m.slice(2));
  assert.equal(replay(g.moves).get("d5"), undefined);
  const h = game();
  for (const m of [
    "a2a4",
    "h7h5",
    "a4a5",
    "h5h4",
    "a5a6",
    "h4h3",
    "a6b7",
    "h3g2",
  ])
    play(h, m.slice(0, 2), m.slice(2));
  play(h, "b7", "a8", "n");
  assert.equal(replay(h.moves).get("a8").type, "n");
});
test("threefold repetition uses full move history", () => {
  const g = game();
  for (let n = 0; n < 2; n++)
    for (const m of ["g1f3", "g8f6", "f3g1", "f6g8"])
      play(g, m.slice(0, 2), m.slice(2));
  assert.equal(g.reason, "Threefold repetition");
});
test("draws, resignation, standings and finality", () => {
  const g = game();
  updateGame(g, "A", { type: "offer", ply: 0 });
  assert.throws(() => updateGame(g, "A", { type: "accept", ply: 0 }));
  updateGame(g, "B", { type: "accept", ply: 0 });
  assert.throws(() => play(g, "a2", "a4"), /ended/);
  const h = game();
  updateGame(h, "A", { type: "resign", ply: 0 });
  const table = standings({
    players: [
      { id: "A", name: "A" },
      { id: "B", name: "B" },
    ],
    games: [g, h],
  });
  assert.deepEqual(
    table.map((r) => [r.id, r.points]),
    [
      ["B", 1.5],
      ["A", 0.5],
    ],
  );
});

test("the opponent can decline a draw or play on, while the sender cannot accept", () => {
  const g = game();
  updateGame(g, "A", { type: "offer", ply: 0 });
  play(g, "e2", "e4");
  assert.equal(g.offer, "A");
  updateGame(g, "B", { type: "decline", ply: 1 });
  assert.equal(g.offer, null);
  updateGame(g, "A", { type: "offer", ply: 1 });
  play(g, "e7", "e5");
  assert.equal(g.offer, null);
  assert.equal(g.result, null);
});
