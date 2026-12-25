import { isDone, winner } from "./competition.js";

export function awardsReady(league) {
  if (league.duel || !isDone(league)) return false;
  if (!league.games.some((g) => g.result && !g.void)) return false;
  // A completed round can still lead to another round or a replay.
  if (league.format === "swiss")
    return league.games.at(-1).round >= league.rounds;
  if (league.format === "knockout" || league.format === "groups")
    return Boolean(league.champion);
  return true;
}

export function cupFor(rank) {
  if (rank === 1) return "gold";
  if (rank === 2) return "silver";
  if (rank === 3) return "bronze";
  return rank <= 8 ? "copper" : "iron";
}

// Leagues, Swiss and Arena use the scoring table, including its tiebreaks.
// In a bracket the last round reached takes precedence over accumulated
// points. Players eliminated in the same round share a place.
export function finalStandings(league, rows) {
  if (!league.champion) return rows;
  const stage = new Map([[league.champion, Infinity]]);
  for (const game of league.games) {
    if (!game.ko || game.void || !winner(game)) continue;
    const loser = winner(game) === game.white ? game.black : game.white;
    stage.set(loser, game.round);
  }

  // Group sizes can differ. Use the same rates as playoff qualification
  // when comparing players who didn't reach the bracket.
  const played = (p) => p.w + p.d + p.l;
  function compare(a, b) {
    if (stage.has(a.id) || stage.has(b.id))
      return (stage.get(b.id) ?? 0) - (stage.get(a.id) ?? 0);
    return (
      b.points / played(b) - a.points / played(a) ||
      b.w / played(b) - a.w / played(a)
    );
  }
  const placed = [...rows].sort(compare);
  let rank;
  return placed.map((p, index) => {
    if (!index || compare(placed[index - 1], p)) rank = index + 1;
    return { ...p, rank };
  });
}
