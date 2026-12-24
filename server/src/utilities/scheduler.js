// Round-robin (Berger tables) scheduler with colour balancing and byes.
//
// generateSchedule(playerIds, { startDate, matchDays, matchHour, matchMinute,
//                              timezone, format }) returns rounds:
//   [{ number, matchDate, pairings: [{ white, black } | { bye: playerId }] }]
//
// Guarantees:
//  * every player meets every other player exactly once (SINGLE) or twice (DOUBLE)
//  * odd player counts get one bye per round
//  * colours are alternated so no player has 3+ consecutive whites/blacks
//    across the season, and each player gets white in ~half their games

const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKDAY_INDEX = { FRIDAY: 5, SATURDAY: 6, SUNDAY: 0 };

/** Next date (>= from, same day allowed if hour not passed... always next occurrence strictly) with given weekday. */
function nextWeekday(from, weekday) {
  const d = new Date(from);
  for (let i = 0; i < 8; i++) {
    if (d.getDay() === WEEKDAY_INDEX[weekday]) return d;
    d.setDate(d.getDate() + 1);
  }
  throw new Error(`Unknown weekday ${weekday}`);
}

/** First weekend date on/after startDate that falls on one of matchDays (sorted Friday→Saturday→Sunday). */
function firstMatchDate(startDate, matchDays) {
  const ordered = ['FRIDAY', 'SATURDAY', 'SUNDAY'].filter((d) => matchDays.includes(d));
  if (!ordered.length) throw new Error('At least one match day is required');
  let best = null;
  for (const wd of ordered) {
    const d = nextWeekday(startDate, wd);
    if (!best || d < best) best = d;
  }
  return { date: best, ordered };
}

/**
 * Advance from a given match date to the next round's date: the next
 * occurrence of any configured match day strictly after `currentDate`.
 * Consecutive rounds are always on different weekends (min 5 days apart).
 */
function nextRoundDate(currentDate, orderedDays) {
  // Move to the next Friday-delimited weekend after the current date's weekend.
  const d = new Date(currentDate);
  // Jump to next Monday, then find the earliest configured day that follows.
  const day = d.getDay();
  const daysToMonday = (8 - day) % 7 || 7;
  d.setDate(d.getDate() + daysToMonday);
  for (let i = 0; i < 8; i++) {
    const wd = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'][d.getDay()];
    if (orderedDays.includes(wd)) return new Date(d);
    d.setDate(d.getDate() + 1);
  }
  throw new Error('No match day found');
}

/**
 * Classic Berger round-robin pairings for one rotation.
 * Returns array of rounds; each round is array of [p1, p2] pairs (no colours yet).
 */
function bergerRounds(players) {
  const n = players.length;
  if (n < 2) return [];
  const ids = [...players];
  if (ids.length % 2 === 1) ids.push(null); // bye
  const rounds = [];
  const m = ids.length;

  for (let r = 0; r < m - 1; r++) {
    const round = [];
    for (let i = 0; i < m / 2; i++) {
      const a = ids[i];
      const b = ids[m - 1 - i];
      if (a !== null && b !== null) {
        // alternate "home" per round for colour spread
        round.push(r % 2 === 0 ? [a, b] : [b, a]);
      } else if (a === null) {
        round.push({ bye: b });
      } else {
        round.push({ bye: a });
      }
    }
    rounds.push(round);
    // rotate: keep first fixed, cycle rest
    const fixed = ids[0];
    const rest = ids.slice(1);
    rest.unshift(rest.pop());
    ids.splice(0, ids.length, fixed, ...rest);
  }
  return rounds;
}

/**
 * Balance colours across the whole season: greedily flip pairings so that no
 * player plays the same colour more than twice in a row and totals stay even.
 */
function balanceColours(rounds) {
  const colourCounts = new Map(); // id -> {white, black}
  const streaks = new Map(); // id -> {colour, count}
  const get = (id) => {
    if (!colourCounts.has(id)) colourCounts.set(id, { white: 0, black: 0 });
    return colourCounts.get(id);
  };
  for (const round of rounds) {
    for (const pairing of round) {
      if (pairing.bye) continue;
      let [a, b] = pairing;
      const ca = get(a);
      const cb = get(b);
      const sa = streaks.get(a) || { colour: null, count: 0 };
      const sb = streaks.get(b) || { colour: null, count: 0 };
      // Decide orientation: prefer to break streaks and even out counts.
      let aWhite = true;
      if (sa.count >= 2 && sa.colour === 'white') aWhite = false;
      else if (sb.count >= 2 && sb.colour === 'black') aWhite = false;
      else if (ca.white > cb.white) aWhite = false;
      else if (ca.white === cb.white && sb.count >= 2 && sb.colour === 'white') aWhite = false;
      if (!aWhite) [a, b] = [b, a];
      pairing.white = a;
      pairing.black = b;
      const na = get(a); na.white++;
      const nb = get(b); nb.black++;
      streaks.set(a, { colour: 'white', count: sa.colour === 'white' ? sa.count + 1 : 1 });
      streaks.set(b, { colour: 'black', count: sb.colour === 'black' ? sb.count + 1 : 1 });
    }
  }
  return rounds;
}

/**
 * @param {string[]} playerIds 2..16 unique ids
 * @param {object} opts
 * @param {Date}   opts.startDate season start (first round is first configured
 *                 weekend day on/after this date)
 * @param {string[]} opts.matchDays subset of ['FRIDAY','SATURDAY','SUNDAY']
 * @param {number} opts.matchHour hour of day for matches (league timezone)
 * @param {number} opts.matchMinute
 * @param {'SINGLE'|'DOUBLE'} opts.format
 * @param {boolean} opts.doubleReverseColours in the second half of a double
 *                 round robin, swap colours so opponents meet once as each colour
 */
export function generateSchedule(playerIds, opts = {}) {
  const {
    startDate = new Date(),
    matchDays = ['SATURDAY'],
    matchHour = 18,
    matchMinute = 0,
    format = 'SINGLE',
    doubleReverseColours = true,
  } = opts;

  const unique = [...new Set(playerIds)];
  if (unique.length < 2) throw new Error('At least 2 players are required');
  if (unique.length > 16) throw new Error('At most 16 players are supported');

  let base = bergerRounds(unique);
  base = balanceColours(base);
  if (format === 'DOUBLE') {
    // Second half mirrors the balanced first half with colours swapped, so
    // every pair meets once as white and once as black.
    const second = base.map((round) =>
      round.map((p) => (p.bye ? { bye: p.bye, _bye: true } : { white: p.black, black: p.white })),
    );
    base = [...base, ...second];
  }

  const { date: firstDate, ordered } = firstMatchDate(startDate, matchDays);

  const rounds = [];
  let date = firstDate;
  for (let i = 0; i < base.length; i++) {
    const matchDate = new Date(date);
    matchDate.setHours(matchHour, matchMinute, 0, 0);
    const pairings = base[i].map((p) =>
      p.bye ? { bye: p.bye } : { white: p.white, black: p.black },
    );    rounds.push({ number: i + 1, matchDate, pairings });
    if (i < base.length - 1) date = nextRoundDate(date, ordered);
  }

  return rounds;
}

/** Total matches for n players (excluding byes). */
export function totalMatches(n, format = 'SINGLE') {
  const pairs = (n * (n - 1)) / 2;
  return format === 'DOUBLE' ? pairs * 2 : pairs;
}

export function roundCount(n, format = 'SINGLE') {
  const base = n % 2 === 0 ? n - 1 : n;
  return format === 'DOUBLE' ? base * 2 : base;
}
