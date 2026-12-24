import { Chess } from "chess.js";

export function weekend() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay()) % 6));
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

export function roundDate(league, round) {
  const d = new Date(league.start + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 7 * (round - 1));
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function schedule(players) {
  const ring = players.map((p) => p.id);
  if (ring.length % 2) ring.unshift(null);
  const games = [];
  for (let r = 0; r < ring.length - 1; r++) {
    for (let i = 0; i < ring.length / 2; i++) {
      let a = ring[i],
        b = ring[ring.length - 1 - i];
      if (!a || !b) continue;
      if (i ? i % 2 : r % 2) [a, b] = [b, a];
      games.push({
        id: games.length + 1,
        round: r + 1,
        white: a,
        black: b,
        moves: [],
        result: null,
        offer: null,
      });
    }
    ring.splice(1, 0, ring.pop());
  }
  return games;
}

export function standings(league) {
  const rows = league.players.map((p) => ({
    ...p,
    w: 0,
    d: 0,
    l: 0,
    points: 0,
  }));
  for (const g of league.games) {
    if (!g.result) continue;
    for (const side of ["white", "black"]) {
      const row = rows.find((p) => p.id === g[side]);
      if (g.result === "½–½") {
        row.d++;
        row.points += 0.5;
      } else if ((g.result === "1–0") === (side === "white")) {
        row.w++;
        row.points++;
      } else row.l++;
    }
  }
  return rows.sort(
    (a, b) =>
      b.points - a.points || b.w - a.w || a.name.localeCompare(b.name, "en"),
  );
}

export function replay(moves) {
  const chess = new Chess();
  for (const move of moves) chess.move(move, { strict: true });
  return chess;
}

export function updateGame(game, player, action) {
  if (game.result) throw Error("This game has ended.");
  if (![game.white, game.black].includes(player))
    throw Error("You are watching this match.");
  if (action.ply !== game.moves.length)
    throw Error("Position changed. Check the latest move.");
  const side = player === game.white ? "white" : "black";
  function end(result, reason) {
    Object.assign(game, { result, reason, offer: null });
  }
  switch (action.type) {
    case "resign":
      return end(side === "white" ? "0–1" : "1–0", "Resignation");
    case "offer":
      if (game.offer) throw Error("A draw offer is already open.");
      game.offer = player;
      return;
    case "accept":
    case "decline":
      if (!game.offer || game.offer === player)
        throw Error("No opposing draw offer.");
      if (action.type === "accept") end("½–½", "Draw by agreement");
      else game.offer = null;
      return;
    case "move": {
      if ((game.moves.length % 2 === 0) !== (side === "white"))
        throw Error("Wait for your turn.");
      const chess = replay(game.moves);
      const { from, to, promotion } = action;
      if (
        ![from, to].every(
          (s) => typeof s === "string" && /^[a-h][1-8]$/.test(s),
        ) ||
        (promotion !== undefined && !["q", "r", "b", "n"].includes(promotion))
      )
        throw Error("Invalid move.");
      let move;
      try {
        move = chess.move({ from, to, promotion });
      } catch {
        throw Error("Illegal move.");
      }
      game.moves.push(move.san);
      if (game.offer !== player) game.offer = null;
      if (chess.isCheckmate())
        end(side === "white" ? "1–0" : "0–1", "Checkmate");
      else if (chess.isStalemate()) end("½–½", "Stalemate");
      else if (chess.isInsufficientMaterial())
        end("½–½", "Insufficient material");
      else if (chess.isThreefoldRepetition())
        end("½–½", "Threefold repetition");
      else if (chess.isDrawByFiftyMoves()) end("½–½", "Fifty-move rule");
      return;
    }
    default:
      throw Error("Unknown action.");
  }
}

export function demoLeague() {
  const players = [
    "Alex Morgan",
    "Maya Chen",
    "Noah Park",
    "Zoe Ellis",
    "Leo Rivera",
    "Sam Brooks",
  ].map((name, i) => ({ name, id: String(i + 1) }));
  const games = schedule(players);
  for (const [i, winner] of [0, 1, 1].entries()) {
    const g = games[i];
    const line = winner
      ? ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]
      : ["f3", "e5", "g4", "Qh4#"];
    Object.assign(g, {
      moves: line,
      result: winner ? "1–0" : "0–1",
      reason: "Checkmate",
    });
  }
  games[3].moves = [
    "e4",
    "e5",
    "Nf3",
    "Nc6",
    "Bc4",
    "Bc5",
    "d3",
    "Nf6",
    "c3",
    "d6",
    "O-O",
    "Bg4",
  ];
  return {
    code: "demo",
    name: "Sunday Knights",
    players,
    games,
    start: weekend(),
  };
}
