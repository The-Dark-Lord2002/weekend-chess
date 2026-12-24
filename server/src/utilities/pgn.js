// PGN export utility — builds a standards-compliant PGN movetext from the
// stored move list plus tournament headers.

/**
 * @param {object} m match row: { pgnHeaders optional precomputed header object }
 * @param {Array<{san:string}>} moves move rows in ply order
 * @param {object} players { white: {username, rating}, black: {username, rating} }
 * @param {object} meta { event, site, date (YYYY.MM.DD), resultTag }
 */
export function buildPgn(moves, players, meta) {
  const headerOrder = [
    'Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result', 'WhiteElo', 'BlackElo', 'TimeControl', 'Termination', 'EndDate',
  ];
  const headers = {
    Event: meta.event,
    Site: meta.site,
    Date: meta.date,
    Round: meta.round ?? '-',
    White: players.white.username,
    Black: players.black.username,
    Result: meta.resultTag,
    WhiteElo: players.white.rating ?? '',
    BlackElo: players.black.rating ?? '',
    TimeControl: meta.timeControl ?? '-',
    Termination: meta.termination ?? 'unterminated',
  };
  if (meta.endDate) headers.EndDate = meta.endDate;

  const lines = [];
  for (const key of headerOrder) {
    if (headers[key] === undefined) continue;
    lines.push(`[${key} "${String(headers[key]).replace(/"/g, '')}"]`);
  }

  // Wrap movetext at 80 chars.
  const tokens = [];
  moves.forEach((mv, i) => {
    if (i % 2 === 0) tokens.push(`${Math.floor(i / 2) + 1}.`);
    tokens.push(mv.san);
  });
  tokens.push(meta.resultTag);

  let body = '';
  let len = 0;
  for (const t of tokens) {
    if (len + t.length + 1 > 80) { lines.push(body); body = ''; len = 0; }
    if (body) { body += ' '; len += 1; }
    body += t; len += t.length;
  }
  if (body) lines.push(body);

  return lines.join('\n') + '\n';
}

export function resultTag(result, endReason) {
  const tag = result === 'WHITE_WIN' ? '1-0' : result === 'BLACK_WIN' ? '0-1' : result === 'DRAW' ? '1/2-1/2' : '*';
  if (!endReason) return tag;
  const reasons = {
    CHECKMATE: 'checkmate',
    STALEMATE: 'stalemate',
    RESIGNATION: `${result === 'WHITE_WIN' ? 'black' : 'white'} resigned`,
    AGREED_DRAW: 'draw agreed',
    TIMEOUT: `${result === 'WHITE_WIN' ? 'black' : 'white'} ran out of time`,
    THREEFOLD: 'threefold repetition',
    FIFTY_MOVE: 'fifty-move rule',
    INSUFFICIENT_MATERIAL: 'insufficient material',
    ABANDONMENT: 'abandoned',
    ADMIN_FORFEIT: 'forfeit',
  };
  return tag;
}
