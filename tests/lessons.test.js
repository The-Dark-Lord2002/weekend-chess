import { test } from "node:test";
import assert from "node:assert/strict";
import { diagram, lessons, openingMoves, openings } from "../src/lessons.js";
import { catalogs } from "../src/i18n.js";

test("the six piece diagrams have legal destinations and reset independently", () => {
  assert.equal(lessons.length, 10);
  const pieces = new Set();
  for (const lesson of lessons.slice(0, 6)) {
    const { chess, targets } = diagram(lesson);
    const start = chess.fen();
    pieces.add(chess.get(lesson.from).type);
    assert.ok(targets.length);
    for (const move of targets) {
      const after = diagram(lesson, { to: move.to });
      assert.equal(after.chess.fen(), move.after);
      assert.equal(after.targets.length, 0);
      assert.equal(diagram(lesson).chess.fen(), start);
    }
  }
  assert.equal(pieces.size, 6);
  assert.deepEqual(
    diagram(lessons[0]).targets.map((m) => m.to),
    ["e3", "e4"],
  );
});
test("castling moves both pieces, en passant removes the bypassed pawn and promotion allows all four choices", () => {
  const [castle, passant, promote] = lessons.slice(6);
  assert.deepEqual(
    diagram(castle).targets.map((m) => m.san),
    ["O-O"],
  );
  const board = diagram(castle, { to: "g1" }).chess;
  assert.equal(board.get("g1").type, "k");
  assert.equal(board.get("f1").type, "r");
  assert.equal(diagram(passant).targets[0].isEnPassant(), true);
  assert.ok(!diagram(passant, { to: "d6" }).chess.get("d5"));
  for (const promotion of ["q", "r", "b", "n"])
    assert.equal(
      diagram(promote, { to: "c8", promotion }).chess.get("c8").type,
      promotion,
    );
});
test("the mate-in-one has just one solution and distinguishes stalemate", () => {
  const lesson = lessons.at(-1),
    { targets } = diagram(lesson);
  const wins = targets.filter((m) =>
    diagram(lesson, { to: m.to }).chess.isCheckmate(),
  );
  assert.deepEqual(
    wins.map((m) => m.san),
    ["Qb7#"],
  );
  assert.ok(
    targets.some((m) => diagram(lesson, { to: m.to }).chess.isStalemate()),
  );
});
test("two openings per side replay from the starting position with correct orientation", () => {
  assert.deepEqual(
    openings.map((o) => o.color),
    ["w", "w", "b", "b"],
  );
  assert.deepEqual(
    openings.map((o) => openingMoves(o).at(-1).san),
    ["O-O", "Nf3", "Nf6", "d6"],
  );
  for (const opening of openings) {
    const sequence = openingMoves(opening);
    assert.equal(sequence.at(-1).color, opening.color);
    for (let i = 1; i < sequence.length; i++)
      assert.equal(sequence[i].before, sequence[i - 1].after);
  }
});
test("lesson and opening names are available in every language", () => {
  for (const catalog of Object.values(catalogs)) {
    for (const { title } of [...lessons, ...openings])
      assert.ok(catalog[title], title);
  }
});
