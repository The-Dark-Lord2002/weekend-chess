import { test } from "node:test";
import assert from "node:assert/strict";
import { schedule, roundDate } from "../src/league.js";
import { gameStatus, matchSchedule } from "../src/matchSchedule.js";

function season(n = 4) {
  const players = Array.from({ length: n }, (_, i) => ({ id: String(i + 1) }));
  return {
    players,
    format: "single",
    start: "2026-12-26",
    games: schedule(players),
  };
}

test("weekly map dates and full round totals survive player and status filters", () => {
  const l = season();
  l.games[0].result = "1–0";
  l.games[1].moves = ["e4"];
  const { visible, counts } = matchSchedule(l);
  assert.deepEqual(counts, { all: 6, upcoming: 4, live: 1, finished: 1 });
  assert.deepEqual(
    visible.map((g) => g.date),
    ["Sat, Dec 26", "Sat, Jan 2", "Sat, Jan 9"],
  );
  const mine = matchSchedule(
    l,
    { player: l.games[1].white, status: "live", round: "1" },
    "fa",
  );
  assert.equal(mine.visible.length, 1);
  assert.equal(mine.visible[0].date, roundDate(l, 1, "fa"));
  assert.equal(mine.visible[0].total, 2);
  assert.equal(mine.visible[0].played, 1);
  assert.deepEqual(mine.visible[0].games, [l.games[1]]);
  assert.deepEqual(mine.counts, { all: 1, upcoming: 0, live: 1, finished: 0 });
  assert.deepEqual(
    matchSchedule(l, { round: "2", status: "finished" }).visible,
    [],
  );
});

test("personal schedule shows a bye without inventing fixtures or extra byes", () => {
  const l = season(5);
  const mine = matchSchedule(l, { player: "2" });
  assert.equal(mine.visible.length, 5);
  assert.equal(mine.counts.all, 4);
  const bye = mine.visible.find((group) => group.byes.length);
  assert.deepEqual(bye.byes, ["2"]);
  assert.equal(bye.games.length, 0);
  assert.equal(
    matchSchedule(l, { player: "2", status: "upcoming" }).visible.length,
    4,
  );
});

test("Swiss byes and knockout advances only appear in their own published rounds", () => {
  const l = season(5);
  l.games = l.games.filter((g) => g.round === 1);
  const id = matchSchedule(l).visible[0].byes[0];
  for (const draw of [
    { format: "swiss", byes: [{ round: 1, id }], rounds: 2 },
    {
      format: "knockout",
      playoffs: [{ round: 1, remaining: 5, automatic: [id] }],
    },
  ]) {
    const map = matchSchedule({ ...l, ...draw }, { player: id });
    assert.equal(map.weekly, false);
    assert.equal(map.options.length, 1);
    assert.deepEqual(map.visible[0].byes, [id]);
    assert.equal(map.visible[0].date, null);
  }
});
test("check-in is upcoming, a running clock is live, and a result is finished", () => {
  const l = season();
  const g = l.games[0];
  g.ready = { id: g.white };
  assert.equal(gameStatus(g), "upcoming");
  g.clock = { since: 1 };
  assert.equal(gameStatus(g), "live");
  g.result = "½–½";
  assert.equal(gameStatus(g), "finished");
  const arena = matchSchedule({ ...l, format: "arena" });
  assert.equal(arena.weekly, false);
  assert.deepEqual(
    arena.visible.map((r) => r.number),
    [3, 2, 1],
  );
});
