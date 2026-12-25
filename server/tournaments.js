import { schedule, standings } from "../src/league.js";
import {
  groupPlan,
  swissDefault,
  swissMax,
  winner,
  formats,
} from "../src/competition.js";
export function settings(msg, capacity, duel) {
  if (duel) return {};
  const format = msg.format || "single";
  if (typeof format !== "string" || !Object.hasOwn(formats, format))
    throw Error("Choose a tournament format.");
  const scoring = msg.scoring === "chess" ? "chess" : "football";
  if (format === "swiss") {
    const rounds = Number(msg.rounds ?? swissDefault(capacity));
    if (
      capacity < 4 ||
      !Number.isInteger(rounds) ||
      rounds < 2 ||
      rounds > swissMax(capacity)
    )
      throw Error("Choose a valid number of Swiss rounds.");
    return { format, scoring, rounds, byes: [] };
  }
  if (format === "groups" && capacity < 8)
    throw Error("Group play needs at least 8 players.");
  if (format === "arena") {
    const duration = Number(msg.duration ?? 60);
    if (![15, 30, 45, 60, 90, 120, 180].includes(duration))
      throw Error("Select an arena length.");
    return { format, scoring, duration, queue: [] };
  }
  return { format, scoring };
}
function pair(l, white, black, round, meta = {}) {
  const g = {
    id: l.games.length + 1,
    white,
    black,
    round,
    moves: [],
    offer: null,
    result: null,
    ...meta,
  };
  l.games.push(g);
  return g;
}
function balanced(l, a, b, round) {
  const balance = (id) =>
    l.games.reduce(
      (n, g) => n + Number(g.white === id) - Number(g.black === id),
      0,
    );
  const d = balance(a) - balance(b);
  return d > 0 || (!d && l.games.length % 2)
    ? pair(l, b, a, round)
    : pair(l, a, b, round);
}
function swiss(l, round) {
  // Random player IDs break seeding ties independently of signup order.
  const pool = standings(l)
    .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id))
    .map((p) => p.id);
  if (pool.length % 2) {
    const i = pool.findLastIndex((id) => !l.byes.some((b) => b.id === id));
    l.byes.push({ round, id: pool.splice(i, 1)[0] });
  }
  const met = new Set(
    l.games.flatMap((g) => [g.white + ":" + g.black, g.black + ":" + g.white]),
  );
  const fresh = (a, b) => !met.has(a + ":" + b);
  const pairs = [];
  // With at most floor(n/2) rounds, each player has at least half the field
  // available. A blocked last pair can always be repaired by splitting a pair.
  while (pool.length) {
    const a = pool.shift();
    const i = pool.findIndex((b) => fresh(a, b));
    if (i >= 0) {
      pairs.push([a, pool.splice(i, 1)[0]]);
      continue;
    }
    const b = pool.shift();
    let fixed = false;
    for (let j = pairs.length - 1; j >= 0; j--) {
      const [x, y] = pairs[j];
      const forward = fresh(a, x) && fresh(b, y);
      if (forward || (fresh(a, y) && fresh(b, x))) {
        pairs[j] = [a, forward ? x : y];
        pairs.push([b, forward ? y : x]);
        fixed = true;
        break;
      }
    }
    if (!fixed) throw Error("Unable to pair this round.");
  }
  for (const [a, b] of pairs) balanced(l, a, b, round);
}
function knockout(l, ids, round) {
  if (ids.length === 1) {
    l.champion = ids[0];
    return;
  }
  const size = 2 ** Math.ceil(Math.log2(ids.length));
  const free = size - ids.length;
  const automatic = ids.slice(0, free);
  l.playoffs ??= [];
  l.playoffs.push({ round, automatic, remaining: ids.length });
  for (let i = free; i < size / 2; i++)
    pair(l, ids[i], ids[size - i - 1], round, { ko: true });
}
function startGroups(l, ids) {
  const { count, spots } = groupPlan(ids.length);
  l.spots = spots;
  l.groups = Array.from({ length: count }, (_, i) =>
    ids.filter((_, k) => k % count === i),
  );
  const fixtures = l.groups.flatMap((group, i) =>
    schedule(group.map((id) => ({ id }))).map((g) => ({ ...g, group: i })),
  );
  l.games = fixtures
    .sort((a, b) => a.round - b.round)
    .map((g, i) => ({ ...g, id: i + 1 }));
}
function qualify(l, round) {
  const winners = [],
    seconds = [];
  for (const ids of l.groups) {
    const rows = standings({
      players: ids.map((id) => ({ id })),
      games: l.games.filter((g) => ids.includes(g.white)),
      scoring: l.scoring,
    }).sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
    winners.push(rows[0]);
    seconds.push(rows[1]);
  }
  const rate = (r) => r.points / (r.w + r.d + r.l);
  const order = (a, b) =>
    rate(b) - rate(a) ||
    b.w / (b.w + b.l + b.d) - a.w / (a.w + a.l + a.d) ||
    a.id.localeCompare(b.id);
  l.qualified = [...winners.sort(order), ...seconds.sort(order)]
    .slice(0, l.spots)
    .map((p) => p.id);
  knockout(l, l.qualified, round);
}
export function launch(l, now) {
  l.startedAt = now;
  const ids = l.players.map((p) => p.id).sort();
  switch (l.format) {
    case "swiss":
      return swiss(l, 1);
    case "knockout":
      return knockout(l, ids, 1);
    case "groups":
      return startGroups(l, ids);
    case "arena":
      l.deadline = now + l.duration * 60000;
      return;
    default:
      l.games = schedule(l.players, l.twice);
  }
}
export function progress(l) {
  if (!l.games.length || l.champion) return;
  const last = l.games.at(-1).round;
  if (l.playoffs) {
    const stage = l.games.filter((g) => g.round === last);
    for (const g of stage) {
      if (g.result === "½–½" && !g.replayed) {
        g.replayed = true;
        pair(l, g.black, g.white, last, { ko: true, replayOf: g.id });
      }
    }
    if (l.games.some((g) => !g.result)) return;
    const ids = [
      ...l.playoffs.at(-1).automatic,
      ...stage.map(winner).filter(Boolean),
    ];
    knockout(l, ids, last + 1);
  } else if (l.games.every((g) => g.result)) {
    if (l.format === "swiss" && last < l.rounds) swiss(l, last + 1);
    if (l.format === "groups") qualify(l, last + 1);
  }
}
export function arenaQueue(l, player, now, join) {
  if (!l.deadline || l.closed || now >= l.deadline)
    throw Error("The arena is not open.");
  if (l.games.some((g) => !g.result && [g.white, g.black].includes(player)))
    throw Error("Finish your current game first.");
  l.queue = l.queue.filter((q) => q.id !== player && q.until > now);
  if (!join) return;
  const opponent = l.queue.shift();
  if (!opponent) {
    l.queue.push({ id: player, until: now + 90000 });
    return;
  }
  const g = balanced(l, opponent.id, player, l.games.length + 1);
  g.clock = { white: l.control.base, black: l.control.base, since: now + 4000 };
  g.startedAt = g.clock.since;
}
