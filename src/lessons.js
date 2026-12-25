import { Chess, DEFAULT_POSITION } from "chess.js";

// Each diagram starts with White to move. Keep the teaching board separate
// from the practice season and any online seat.
export const lessons = [
  { title: "pawn", from: "e2", fen: DEFAULT_POSITION },
  { title: "knight", from: "d4", fen: "7k/8/2p5/3P4/2PN4/8/8/6K1 w - - 0 1" },
  { title: "bishop", from: "d4", fen: "6k1/8/5p2/8/3B4/8/1P6/6K1 w - - 0 1" },
  { title: "rook", from: "d4", fen: "6k1/3p4/8/8/1P1R4/8/8/6K1 w - - 0 1" },
  { title: "queen", from: "d4", fen: "7k/8/5p2/8/3Q4/8/3P4/6K1 w - - 0 1" },
  { title: "king", from: "d4", fen: "8/8/5k2/8/3K4/8/8/8 w - - 0 1" },
  {
    title: "Castling",
    from: "e1",
    fen: "4k3/8/8/8/8/8/8/4K2R w K - 0 1",
    target: "g1",
  },
  {
    title: "En passant",
    from: "e5",
    fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2",
    target: "d6",
  },
  { title: "Promote pawn", from: "c7", fen: "7k/2P5/8/8/8/8/8/4K3 w - - 0 1" },
  { title: "Checkmate", from: "c7", fen: "k7/2Q5/2K5/8/8/8/8/8 w - - 0 1" },
];

export function diagram(lesson, move) {
  const chess = new Chess(lesson.fen);
  if (move) chess.move({ from: lesson.from, ...move });
  const targets = move
    ? []
    : chess
        .moves({ square: lesson.from, verbose: true })
        .filter((m) => !lesson.target || m.to === lesson.target);
  return { chess, targets };
}

// Short illustrative variations. Each example ends with a move by the featured side.
export const openings = [
  { title: "Italian Game", color: "w", line: "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O" },
  { title: "Queen’s Gambit", color: "w", line: "d4 d5 c4 e6 Nc3 Nf6 Nf3" },
  {
    title: "Sicilian Defense",
    color: "b",
    line: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6",
  },
  {
    title: "King’s Indian Defense",
    color: "b",
    line: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6",
  },
];
export function openingMoves(opening) {
  const chess = new Chess();
  return opening.line
    .split(" ")
    .map((san) => chess.move(san, { strict: true }));
}
