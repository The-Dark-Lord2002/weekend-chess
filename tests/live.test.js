import { test } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { boardHistory, previewMove, refreshInterval } from "../src/live.js";
import { replay, demoLeague } from "../src/league.js";

const game = { white: "a", black: "b", moves: [] };

test("live board polls fastest while waiting for the opponent and slows on inactive screens", () => {
  assert.equal(refreshInterval(game, "b", true, false), 200);
  assert.equal(
    refreshInterval({ ...game, moves: ["e4"] }, "a", true, true),
    200,
  );
  assert.equal(refreshInterval(game, "a", true, false), 650);
  assert.equal(refreshInterval(game, "observer", true, false), 450);
  assert.equal(refreshInterval(game, "b", false, false), 1700);
  assert.equal(
    refreshInterval({ ...game, result: "½–½" }, "a", true, false),
    1700,
  );
  assert.equal(refreshInterval(undefined, "a", false, true), 350);
});

test("preview moves are disposable and never change the confirmed clock or result", () => {
  const move = new Chess().move("e4");
  const source = {
    ...game,
    clock: { white: 60000, black: 60000, since: 1000 },
  };
  const before = structuredClone(source);
  const preview = previewMove(source, move, { inc: 2000 }, 4500);
  assert.deepEqual(preview.moves, ["e4"]);
  assert.deepEqual(preview.clock, { white: 58500, black: 60000, since: 4500 });
  assert.equal(preview.result, undefined);
  assert.deepEqual(source, before);
  assert.equal(
    previewMove(source, move, { daily: true, base: 86400000 }, 4500).clock
      .white,
    86400000,
  );
  assert.deepEqual(previewMove(game, move, null, 4500).moves, ["e4"]);
});

test("incremental board history agrees with full replay on corrections, castling, en passant and promotion", () => {
  for (const moves of [
    ...demoLeague().games.map((g) => g.moves),
    ["e4", "a6", "e5", "d5", "exd6"],
    ["a4", "h5", "a5", "h4", "a6", "h3", "axb7", "hxg2", "bxa8=Q"],
  ]) {
    let history = [];
    for (let i = 1; i <= moves.length; i++) {
      const prefix = moves.slice(0, i);
      const next = boardHistory(prefix, history);
      if (i > 1) assert.equal(next[0], history[0]);
      assert.equal(next.at(-1).after, replay(prefix).fen());
      assert.equal(boardHistory([...prefix], next), next);
      history = next;
    }
  }
  const rejected = boardHistory(["e4", "e5", "Nf3"]);
  const changed = boardHistory(["e4", "c5"], rejected);
  assert.equal(changed.at(-1).after, replay(["e4", "c5"]).fen());
  assert.deepEqual(boardHistory([], rejected), []);
});
