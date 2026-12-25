import { replay, updateGame } from "../src/league.js";
import { remaining, onMove } from "../src/competition.js";
import { progress } from "./tournaments.js";

function canMate(g, side) {
  const pieces = replay(g.moves)
    .board()
    .flat()
    .filter((p) => p && p.type !== "k");
  const own = pieces.filter((p) => p.color === side[0]);
  if (!own.length) return false;
  if (own.some((p) => "pqr".includes(p.type))) return true;
  if (own.length === 1 && own[0].type === "n")
    return pieces.some((p) => p.color !== side[0] && !"q".includes(p.type));
  if (own.every((p) => p.type === "b")) {
    return (
      pieces.some((p) => "pn".includes(p.type)) ||
      new Set(
        pieces
          .filter((p) => p.type === "b")
          .map((p) => (p.square.charCodeAt(0) + Number(p.square[1])) % 2),
      ).size > 1
    );
  }
  return true;
}
function stop(g, now) {
  if (!g.clock) return;
  const side = onMove(g);
  g.clock[side] = remaining(g, side, now);
}
export function expire(l, now) {
  const end = l.deadline && now >= l.deadline && !l.closed;
  let dirty = false;
  for (const g of l.games) {
    if (g.result) continue;
    if (g.ready && now >= g.ready.until) {
      delete g.ready;
      dirty = true;
    }
    if (!g.clock) continue;
    const side = onMove(g);
    if (!remaining(g, side, Math.min(l.deadline ?? now, now))) {
      // A late poll must not shift the recorded moment of the flag.
      g.endedAt = g.clock.since + g.clock[side];
      g.clock[side] = 0;
      const mate = canMate(g, side === "white" ? "black" : "white");
      g.result = mate ? (side === "white" ? "0–1" : "1–0") : "½–½";
      g.reason = mate ? "Time expired" : "Time expired · insufficient material";
      g.offer = null;
      dirty = true;
    } else if (end) {
      stop(g, l.deadline);
      Object.assign(g, {
        result: "–",
        reason: "Arena ended · unscored",
        void: true,
        endedAt: l.deadline,
        offer: null,
      });
    }
  }
  if (end) {
    l.closed = true;
    l.queue = [];
    dirty = true;
  }
  if (l.queue?.some((q) => now >= q.until)) {
    l.queue = l.queue.filter((q) => now < q.until);
    dirty = true;
  }
  if (dirty) progress(l);
  return dirty;
}

export function play(l, g, player, msg, now) {
  if (g.result) throw Error("This game has ended.");
  if (msg.ply !== g.moves.length)
    throw Error("Position changed. Check the latest move.");
  if (msg.type === "forfeit") {
    if (
      l.duel ||
      player !== l.players[0].id ||
      g.moves.length ||
      g.clock ||
      !["white", "black"].includes(msg.absent)
    )
      throw Error("Only the host can award an unstarted fixture.");
    g.result = msg.absent === "white" ? "0–1" : "1–0";
    g.reason = "Forfeit · host decision";
    g.endedAt = now;
    g.offer = null;
    delete g.ready;
    progress(l);
    return;
  }
  if (player !== g.white && player !== g.black)
    throw Error("You are watching this match.");
  const c = l.control;
  if (msg.type === "ready" || msg.type === "unready") {
    if (!c || g.clock) throw Error("No check-in needed.");
    if (msg.type === "unready") {
      if (g.ready?.id === player) delete g.ready;
      return;
    }
    if (
      !c.daily &&
      l.games.some(
        (x) =>
          x !== g &&
          !x.result &&
          (x.clock || x.ready?.id === player) &&
          [x.white, x.black].includes(player),
      )
    )
      throw Error(
        "Finish your active game or cancel your other check-in first.",
      );
    if (!g.ready || g.ready.id === player) {
      g.ready = { id: player, until: now + (c.daily ? 7 * 86400000 : 120000) };
      return;
    }
    delete g.ready;
    g.clock = { white: c.base, black: c.base, since: now + 4000 };
    g.startedAt = g.clock.since;
    return;
  }
  if (c && !g.clock && msg.type !== "resign")
    throw Error("Both players must be ready.");
  if (g.clock && now < g.clock.since) throw Error("Wait for the countdown.");
  const side = onMove(g);
  const left = g.clock ? remaining(g, side, now) : 0;
  updateGame(g, player, msg);
  if (!g.clock && msg.type === "move" && g.moves.length === 1)
    g.startedAt = now;
  if (g.clock && msg.type === "move") {
    g.clock[side] = c.daily ? c.base : left + c.inc;
    g.clock.since = now;
  } else if (g.clock && g.result) g.clock[side] = left;
  if (g.result) {
    g.endedAt = now;
    delete g.ready;
    progress(l);
  }
}
