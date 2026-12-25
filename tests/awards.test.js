import { test } from "node:test";
import assert from "node:assert/strict";
import { launch, progress } from "../server/tournaments.js";
import { standings } from "../src/league.js";
import { awardsReady, cupFor, finalStandings } from "../src/awardRules.js";

function tournament(format, size) {
  const league = {
    format,
    players: Array.from({ length: size }, (_, i) => ({ id: String(i + 1) })),
    games: [],
    rounds: 2,
    byes: [],
    twice: format === "return",
  };
  launch(league, 0);
  return league;
}
const results = (l) => finalStandings(l, standings(l));

test("a 30-player club gets a cup for every place after the very last game", () => {
  const l = tournament("single", 30);
  for (const g of l.games) {
    assert.equal(awardsReady(l), false);
    g.result = Number(g.white) < Number(g.black) ? "1–0" : "0–1";
  }
  assert.equal(awardsReady(l), true);
  assert.deepEqual(
    results(l).map((p) => cupFor(p.rank)),
    [
      "gold",
      "silver",
      "bronze",
      ...Array(5).fill("copper"),
      ...Array(22).fill("iron"),
    ],
  );
  assert.equal(awardsReady({ ...l, duel: true }), false);
});

test("players still tied after tiebreaks share cups with competition ranking", () => {
  const l = tournament("return", 4);
  for (const g of l.games) {
    g.result =
      [g.white, g.black].sort().join("") === "12"
        ? "½–½"
        : g.white < g.black
          ? "1–0"
          : "0–1";
  }
  assert.equal(awardsReady(l), true);
  assert.deepEqual(
    results(l).map((p) => p.rank),
    [1, 1, 3, 4],
  );
  for (const g of l.games) g.result = "½–½";
  assert.ok(results(l).every((p) => cupFor(p.rank) === "gold"));
});

test("Swiss awards wait for the last round, arena awards for closing with a scored game", () => {
  const l = tournament("swiss", 5);
  for (const g of l.games) g.result = "1–0";
  assert.equal(awardsReady(l), false);
  progress(l);
  assert.equal(awardsReady(l), false);
  for (const g of l.games) g.result ??= "0–1";
  progress(l);
  assert.equal(awardsReady(l), true);
  assert.deepEqual(results(l), standings(l));
  const arena = {
    format: "arena",
    games: [{ result: "1–0" }, { result: "–", void: true }],
  };
  assert.equal(awardsReady(arena), false);
  arena.closed = true;
  assert.equal(awardsReady(arena), true);
  arena.games.shift();
  assert.equal(awardsReady(arena), false);
});

test("a knockout replay must settle the final, with shared bronze and byes respected", () => {
  const l = tournament("knockout", 7);
  for (let i = 0; i < 2; i++) {
    for (const g of l.games) g.result ??= "1–0";
    assert.equal(awardsReady(l), false);
    progress(l);
  }
  const final = l.games.at(-1);
  final.result = "½–½";
  assert.equal(awardsReady(l), false);
  progress(l);
  assert.equal(awardsReady(l), false);
  const replay = l.games.at(-1);
  assert.equal(replay.replayOf, final.id);
  replay.result = "1–0";
  progress(l);
  assert.equal(awardsReady(l), true);
  const placed = results(l);
  assert.equal(placed[0].id, replay.white);
  assert.equal(placed[1].id, replay.black);
  assert.deepEqual(
    placed.map((p) => p.rank),
    [1, 2, 3, 3, 5, 5, 5],
  );
});

test("winning the bracket outranks a higher group score and keeps all nonqualifiers", () => {
  const l = tournament("groups", 10);
  for (const game of l.games)
    game.result = game.white < game.black ? "1–0" : "0–1";
  assert.equal(awardsReady(l), false);
  progress(l);
  for (const game of l.games) if (game.ko) game.result = "0–1";
  progress(l);
  l.games.at(-1).result = "1–0";
  progress(l);
  assert.equal(awardsReady(l), true);
  const placed = results(l);
  assert.equal(placed[0].id, l.champion);
  assert.deepEqual(
    placed.slice(0, 4).map((p) => p.rank),
    [1, 2, 3, 3],
  );
  assert.equal(new Set(placed.map((p) => p.id)).size, 10);
  assert.ok(placed.slice(4).every((p) => !l.qualified.includes(p.id)));
});

test("a finalist with fewer points due to a bye can win the cup outright", () => {
  const l = tournament("knockout", 3);
  const first = l.games[0];
  first.result = "½–½";
  progress(l);
  l.games.at(-1).result = "1–0";
  progress(l);
  const final = l.games.at(-1);
  final.result = "1–0";
  progress(l);
  const placed = results(l);
  assert.equal(placed[0].id, final.white);
  assert.ok(placed[0].points < placed[1].points);
  assert.deepEqual(
    placed.map((p) => p.rank),
    [1, 2, 3],
  );
});
