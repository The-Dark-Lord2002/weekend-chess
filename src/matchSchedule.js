import { roundDate } from "./league.js";

export function gameStatus(g) {
  if (g.result) return "finished";
  return g.clock || g.moves.length ? "live" : "upcoming";
}

// Group the full draw first. Filtering a player or a live game out of the
// view must never create a bye or change a round's total.
export function matchSchedule(
  league,
  { player = "", round = "all", status = "all" } = {},
  language = "en",
) {
  const arena = league.format === "arena";
  const weekly =
    !!league.start &&
    !league.duel &&
    (!league.format || ["single", "return"].includes(league.format));
  const rounds = new Map();
  for (const game of league.games) {
    if (!rounds.has(game.round)) {
      rounds.set(game.round, {
        number: game.round,
        date: weekly ? roundDate(league, game.round, language) : null,
        games: [],
        byes: [],
        total: 0,
        played: 0,
      });
    }
    const group = rounds.get(game.round);
    group.games.push(game);
    group.total++;
    if (game.result && !game.void) group.played++;
  }
  for (const stage of league.playoffs || []) {
    const group = rounds.get(stage.round);
    if (group) {
      group.stage = stage.remaining;
      group.byes.push(...stage.automatic);
    }
  }
  for (const bye of league.byes || []) rounds.get(bye.round)?.byes.push(bye.id);
  if (weekly && league.players.length % 2) {
    for (const group of rounds.values()) {
      const paired = new Set(group.games.flatMap((g) => [g.white, g.black]));
      group.byes = league.players
        .filter((p) => !paired.has(p.id))
        .map((p) => p.id);
    }
  }

  const counts = { all: 0, upcoming: 0, live: 0, finished: 0 };
  const visible = [];
  const options = Array.from(rounds.values());
  if (arena) options.reverse();
  for (const group of options) {
    if (round !== "all" && group.number !== Number(round)) continue;
    const games = group.games.filter((g) => {
      if (player && g.white !== player && g.black !== player) return false;
      const state = gameStatus(g);
      counts.all++;
      counts[state]++;
      return status === "all" || state === status;
    });
    const byes =
      status === "all"
        ? group.byes.filter((id) => !player || id === player)
        : [];
    if (games.length || byes.length) visible.push({ ...group, games, byes });
  }
  return { options, visible, counts, weekly };
}
