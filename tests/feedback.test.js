import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cues, gameFeedback } from "../src/feedback.js";
import { updateGame } from "../src/league.js";

function room(me = "A") {
  return {
    board: 1,
    me,
    champion: false,
    league: {
      code: "club",
      games: [
        { id: 1, white: "A", black: "B", moves: [], result: null },
        { id: 2, white: "C", black: "D", moves: [], result: null },
      ],
    },
  };
}

test("only a newly committed move on the current board makes a move sound", () => {
  const start = room();
  assert.equal(gameFeedback(null, start), null);
  const next = structuredClone(start);
  next.league.games[0].moves.push("e4");
  assert.equal(gameFeedback(start, next).cue, "move");
  assert.equal(gameFeedback(next, structuredClone(next)), null);
  assert.equal(gameFeedback(next, start), null);
  assert.equal(gameFeedback({ ...start, board: 2 }, next), null);
  assert.equal(gameFeedback({ ...start, board: null }, next), null);
  assert.equal(
    gameFeedback(start, { ...next, league: { ...next.league, code: "other" } }),
    null,
  );
  assert.equal(gameFeedback(start, { ...next, me: "B" }), null);
  const other = structuredClone(start);
  other.league.games[1].moves.push("d4");
  assert.equal(gameFeedback(start, other), null);
  for (const [san, cue] of [
    ["exd5", "capture"],
    ["O-O-O", "castle"],
    ["a8=Q", "promote"],
    ["Qxf7+", "check"],
    ["a8=Q+", "check"],
  ]) {
    const changed = structuredClone(start);
    changed.league.games[0].moves.push(san);
    assert.equal(gameFeedback(start, changed).cue, cue);
  }
});

test("checkmate sounds once for both sides and spectators, with fireworks for the winner or practice", () => {
  for (const [me, expected] of [
    ["A", null],
    ["B", "game"],
    ["C", null],
    [null, "game"],
  ]) {
    const game = room(me);
    if (!me) game.league.code = "demo";
    const g = game.league.games[0];
    const play = (from, to) =>
      updateGame(g, g.moves.length % 2 ? g.black : g.white, {
        type: "move",
        from,
        to,
        ply: g.moves.length,
      });
    play("f2", "f3");
    play("e7", "e5");
    play("g2", "g4");
    const previous = structuredClone(game);
    play("d8", "h4");
    const event = gameFeedback(previous, game);
    assert.equal(event.cue, "mate");
    assert.equal(event.victory, expected);
    assert.equal(gameFeedback(game, structuredClone(game)), null);
    assert.equal(gameFeedback(null, game), null);
  }
});

test("resignation, timeouts, shared draws and unscored boards stay distinct", () => {
  for (const [reason, result, cue] of [
    ["Resignation", "1–0", "win"],
    ["Time expired", "0–1", "end"],
    ["Draw by agreement", "½–½", "draw"],
    ["Stalemate", "½–½", "draw"],
  ]) {
    const before = room(),
      after = room();
    Object.assign(after.league.games[0], { reason, result });
    assert.equal(gameFeedback(before, after).cue, cue);
    assert.equal(
      gameFeedback(before, after).victory,
      cue === "win" ? "game" : null,
    );
  }
  const after = room();
  Object.assign(after.league.games[0], { result: "–", void: true });
  assert.equal(gameFeedback(room(), after), null);
});

test("a new champion can celebrate from standings even when another match decides first place", () => {
  const before = { ...room(), board: null };
  const after = structuredClone(before);
  Object.assign(after.league.games[1], {
    result: "0–1",
    reason: "Time expired",
  });
  assert.equal(gameFeedback(before, after), null);
  after.champion = true;
  assert.equal(gameFeedback(before, after).victory, "champion");
  assert.equal(gameFeedback(after, structuredClone(after)), null);
});

test("every sound cue uses short local PCM samples and stays below clipping", () => {
  for (const sequence of Object.values(cues)) {
    for (const [sample, time, rate, volume] of sequence) {
      const file = readFileSync(
        new URL("../public/sounds/" + sample + ".wav", import.meta.url),
      );
      assert.equal(file.toString("ascii", 0, 4), "RIFF");
      assert.equal(file.toString("ascii", 8, 12), "WAVE");
      assert.equal(file.readUInt16LE(20), 1);
      assert.equal(file.readUInt16LE(22), 1);
      assert.equal(file.readUInt32LE(24), 24000);
      assert.ok(time >= 0 && time < 0.3 && rate > 0 && volume > 0);
      assert.ok(file.length > 1000 && file.length < 48044);
    }
    // Samples decay quickly. Check the actual combined waveform at 24 kHz.
    const mix = new Float32Array(48000);
    for (const [sample, time, rate, volume] of sequence) {
      const file = readFileSync(
        new URL("../public/sounds/" + sample + ".wav", import.meta.url),
      );
      for (let i = 0; Math.floor(i * rate) * 2 + 45 < file.length; i++)
        mix[Math.round(time * 24000) + i] +=
          (file.readInt16LE(44 + 2 * Math.floor(i * rate)) / 32768) * volume;
    }
    const peak = mix.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    assert.ok(peak > 0.05 && peak < 1);
  }
});
