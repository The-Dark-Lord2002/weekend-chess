import { Chess } from "chess.js";
import { onMove, remaining } from "./competition.js";

// Only the display uses cached positions. The server still validates the
// complete game, including repetition, on every move.
export function boardHistory(moves, previous = []) {
  let common = 0;
  while (common < moves.length && previous[common]?.san === moves[common])
    common++;
  if (common === moves.length && common === previous.length) return previous;
  const history = previous.slice(0, common);
  const position = new Chess(history.at(-1)?.after);
  for (let i = common; i < moves.length; i++)
    history.push(position.move(moves[i], { strict: true }));
  return history;
}

export function previewMove(game, move, control, now) {
  const view = { ...game, moves: [...game.moves, move.san] };
  if (game.clock) {
    const side = onMove(game);
    view.clock = {
      ...game.clock,
      since: now,
      [side]: control.daily
        ? control.base
        : remaining(game, side, now) + control.inc,
    };
  }
  return view;
}

export function refreshInterval(game, me, playing, timed) {
  if (playing && game && !game.result) {
    const mine = game.white === me || game.black === me;
    if (mine && game[onMove(game)] !== me) return 200;
    if (mine) return 650;
    return 450;
  }
  return timed ? 350 : 1700;
}
