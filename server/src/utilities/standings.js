// League standings computation with the four tie-break rules:
//   1. total points
//   2. head-to-head result between tied players
//   3. number of wins
//   4. Sonneborn-Berger score
// Pure function: takes players and matches, returns a sorted table.

/**
 * @param {Array<{id:string, username:string, avatarUrl?:string|null, rating:number}>} players
 * @param {Array<{whiteId:string, blackId:string, result:'WHITE_WIN'|'BLACK_WIN'|'DRAW'|null,
 *                status:string, winnerId?:string|null}>} matches
 *   completed league matches (status COMPLETED or FORFEITED)
 * @returns sorted standings rows
 */
export function computeStandings(players, matches) {
  const byId = new Map(players.map((p) => [p.id, { ...p }]));
  const rows = new Map();

  for (const p of players) {
    rows.set(p.id, {
      userId: p.id,
      username: p.username,
      avatarUrl: p.avatarUrl ?? null,
      rating: p.rating,
      played: 0, wins: 0, draws: 0, losses: 0, points: 0,
      whiteGames: 0, blackGames: 0,
      form: [], // last 5 results, chronological
      headToHead: new Map(), // opponentId -> points earned
      sb: 0,
      rank: 0,
    });
  }
  if (!rows.size) return [];

  // Opponent final points for Sonneborn-Berger (computed in a second pass)
  const h2hMatches = [];

  const ordered = [...matches].sort((a, b) =>
    String(a.endedAt ?? a.scheduledAt ?? '').localeCompare(String(b.endedAt ?? b.scheduledAt ?? '')),
  );

  for (const m of ordered) {
    const white = rows.get(m.whiteId);
    const black = rows.get(m.blackId);
    if (!white || !black) continue;
    const decided = m.result === 'WHITE_WIN' || m.result === 'BLACK_WIN' || m.result === 'DRAW';
    if (!decided) continue;
    white.played++; black.played++;
    white.whiteGames++; black.blackGames++;

    let wPts = 0, bPts = 0;
    if (m.result === 'WHITE_WIN') { white.wins++; black.losses++; wPts = 1; white.form.push('W'); black.form.push('L'); }
    else if (m.result === 'BLACK_WIN') { black.wins++; white.losses++; bPts = 1; white.form.push('L'); black.form.push('W'); }
    else { white.draws++; black.draws++; wPts = 0.5; bPts = 0.5; white.form.push('D'); black.form.push('D'); }
    white.points += wPts; black.points += bPts;
    white.headToHead.set(m.blackId, (white.headToHead.get(m.blackId) || 0) + wPts);
    black.headToHead.set(m.whiteId, (black.headToHead.get(m.whiteId) || 0) + bPts);
    h2hMatches.push(m);
  }

  const list = [...rows.values()];
  for (const r of list) r.form = r.form.slice(-5).reverse();

  // Sonneborn-Berger: sum of (full point per defeated opponent's final score,
  // half point per drawn opponent's final score).
  for (const m of h2hMatches) {
    const white = rows.get(m.whiteId);
    const black = rows.get(m.blackId);
    const scoreOf = (id) => rows.get(id)?.points ?? 0;
    if (m.result === 'WHITE_WIN') white.sb += scoreOf(m.blackId);
    else if (m.result === 'BLACK_WIN') black.sb += scoreOf(m.whiteId);
    else { white.sb += scoreOf(m.blackId) / 2; black.sb += scoreOf(m.whiteId) / 2; }
  }

  // Sort with tie-break chains. Group by primary score, then break ties
  // recursively using head-to-head among the tied group, then wins, then SB.
  const sortGroup = (group) => {
    // head-to-head among this group
    const h2hScore = new Map(group.map((r) => {
      let pts = 0;
      for (const other of group) {
        if (other.userId === r.userId) continue;
        pts += r.headToHead.get(other.userId) || 0;
      }
      return [r.userId, pts];
    }));
    group.sort((a, b) => {
      const h2h = (h2hScore.get(b.userId) || 0) - (h2hScore.get(a.userId) || 0);
      if (h2h !== 0) return h2h;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.sb !== a.sb) return b.sb - a.sb;
      return a.username.localeCompare(b.username);
    });
  };

  // order by points desc, group equal points, sort inside each group
  list.sort((a, b) => b.points - a.points);
  const result = [];
  let i = 0;
  while (i < list.length) {
    let j = i;
    while (j < list.length && list[j].points === list[i].points) j++;
    const group = list.slice(i, j);
    if (group.length > 1) sortGroup(group);
    result.push(...group);
    i = j;
  }

  result.forEach((r, idx) => {
    r.rank = idx + 1;
    r.winRate = r.played ? +(r.points / r.played).toFixed(3) : 0;
    delete r.headToHead;
  });

  return result;
}
