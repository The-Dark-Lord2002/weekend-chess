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

test("checkmate gives each player one personal result and keeps spectators neutral", () => {
  for (const [me, expected, cue] of [
    ["A", "loss", "loss"],
    ["B", "win", "mate"],
    ["C", null, "mate"],
    [null, "win", "mate"],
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
    assert.equal(event.cue, cue);
    assert.equal(event.outcome, expected);
    assert.equal(gameFeedback(game, structuredClone(game)), null);
    assert.equal(gameFeedback(null, game), null);
  }
});

test("resignation, timeouts, shared draws and unscored boards stay distinct", () => {
  for (const [reason, result, cue] of [
    ["Resignation", "1–0", "win"],
    ["Time expired", "0–1", "loss"],
    ["Draw by agreement", "½–½", "draw"],
    ["Stalemate", "½–½", "draw"],
  ]) {
    const before = room(),
      after = room();
    Object.assign(after.league.games[0], { reason, result });
    assert.equal(gameFeedback(before, after).cue, cue);
    assert.equal(
      gameFeedback(before, after).outcome,
      ["win", "loss"].includes(cue) ? cue : null,
    );
  }
  const after = room();
  Object.assign(after.league.games[0], { result: "–", void: true });
  assert.equal(gameFeedback(room(), after), null);
});

test("a loss plays the full Fallen King clip once at its original pitch and gain", () => {
  assert.deepEqual(cues.loss, [["fallen-king", 0, 1, 1]]);
  const sample = readFileSync(
    new URL("../public/sounds/fallen-king.wav", import.meta.url),
  );
  assert.equal(sample.readUInt16LE(22), 2);
  assert.equal(sample.readUInt32LE(24), 48000);
  assert.equal(sample.readUInt32LE(40) / sample.readUInt32LE(28), 1.55);
});

test("only the losing seat hears the bells, including when off the board", () => {
  for (const reason of [
    "Resignation",
    "Time expired",
    "Forfeit · host decision",
  ]) {
    for (const me of ["A", "B", "C"]) {
      const before = room(me);
      const after = structuredClone(before);
      const game = after.league.games[0];
      Object.assign(game, { result: "1–0", reason });
      const event = gameFeedback(before, after);
      assert.equal(event.cue, me === "B" ? "loss" : me === "A" ? "win" : "end");
      assert.equal(
        event.outcome,
        me === "B" ? "loss" : me === "A" ? "win" : null,
      );
      before.board = after.board = null;
      assert.equal(
        gameFeedback(before, after)?.cue,
        me === "B" ? "loss" : me === "A" ? "win" : undefined,
      );
      assert.equal(gameFeedback(after, structuredClone(after)), null);
    }
  }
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
  assert.equal(gameFeedback(before, after).outcome, "champion");
  assert.equal(gameFeedback(after, structuredClone(after)), null);
});

test("every sound cue uses short local PCM samples and stays below clipping", () => {
  for (const sequence of Object.values(cues)) {
    // Mix two seconds at 48 kHz, keeping both stereo channels. The shorter
    // board sounds are mono at 24 kHz, and play equally in both channels.
    const mix = new Float32Array(2 * 48000 * 2);
    for (const [sample, time, rate, volume] of sequence) {
      const file = readFileSync(
        new URL("../public/sounds/" + sample + ".wav", import.meta.url),
      );
      assert.equal(file.toString("ascii", 0, 4), "RIFF");
      assert.equal(file.toString("ascii", 8, 12), "WAVE");
      assert.equal(file.readUInt16LE(20), 1);
      assert.equal(file.readUInt16LE(34), 16);
      const channels = file.readUInt16LE(22);
      const hz = file.readUInt32LE(24);
      assert.ok([1, 2].includes(channels) && [24000, 48000].includes(hz));
      assert.ok(time >= 0 && time < 0.5 && rate > 0 && volume > 0);
      assert.equal(file.toString("ascii", 36, 40), "data");
      const samples = file.readUInt32LE(40);
      assert.equal(file.length, 44 + samples);
      const frames = samples / (2 * channels);
      const step = (rate * hz) / 48000;
      const start = Math.round(time * 48000);
      assert.ok(
        frames > 0 && start + Math.ceil(frames / step) <= mix.length / 2,
      );
      for (let i = 0; Math.floor(i * step) < frames; i++) {
        const offset = 44 + 2 * channels * Math.floor(i * step);
        for (let side = 0; side < 2; side++) {
          const index = offset + 2 * (side % channels);
          mix[2 * (start + i) + side] +=
            (file.readInt16LE(index) / 32768) * volume;
        }
      }
    }
    const peak = mix.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    assert.ok(peak > 0.05 && peak < 1);
  }
});
