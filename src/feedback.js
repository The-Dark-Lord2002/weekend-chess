import { winner } from "./competition.js";

// Compare committed positions, never clicks or the replay cursor. The same
// comparison works for local practice, server replies and live spectators.
export function gameFeedback(previous, current) {
  const { league, me, board, champion } = current;
  if (
    !previous ||
    previous.league.code !== league.code ||
    previous.me !== me ||
    previous.league === league
  )
    return null;

  const practice = league.code === "demo";
  const oldGame = (g) => previous.league.games[g.id - 1];
  const watching =
    board && previous.board === board ? league.games[board - 1] : null;
  const before = watching && oldGame(watching);
  const finished = league.games.find((g) => {
    if (g.void || !winner(g)) return false;
    if (practice ? g !== watching : me !== g.white && me !== g.black)
      return false;
    const prior = oldGame(g);
    return prior && !prior.result;
  });
  const title = champion && !previous.champion;
  if (finished && !practice && winner(finished) !== me && !title) {
    return { cue: "loss", outcome: "loss", game: finished };
  }
  const event = {
    cue: null,
    outcome: title ? "champion" : finished ? "win" : null,
    game: finished,
  };
  if (finished?.reason === "Checkmate" && (practice || winner(finished) === me))
    event.cue = "mate";
  else if (finished || title) event.cue = "win";
  else if (before && !before.result && !watching.void) {
    if (watching.result) {
      event.cue =
        watching.reason === "Checkmate"
          ? "mate"
          : watching.result === "½–½"
            ? "draw"
            : "end";
    } else if (watching.moves.length > before.moves.length) {
      const san = watching.moves.at(-1);
      if (san.endsWith("+")) event.cue = "check";
      else if (san.includes("=")) event.cue = "promote";
      else if (san.startsWith("O-O")) event.cue = "castle";
      else if (san.includes("x")) event.cue = "capture";
      else event.cue = "move";
    }
  }
  return event.cue ? event : null;
}

// Each hit specifies the sample, offset in seconds, playback rate and gain.
const tap = ["move", 0, 1, 0.59];
const knock = ["take", 0, 0.89, 0.64];
export const cues = {
  move: [tap],
  capture: [knock, ["move", 0.064, 0.75, 0.68]],
  castle: [tap, ["take", 0.127, 0.81, 0.55]],
  promote: [tap, ["bell", 0.06, 0.84, 0.16], ["bell", 0.17, 1.26, 0.12]],
  check: [tap, ["bell", 0.044, 1, 0.23]],
  mate: [knock, ["bell", 0.058, 0.62, 0.25], ["bell", 0.224, 0.93, 0.23]],
  win: [
    ["bell", 0, 0.72, 0.23],
    ["bell", 0.16, 1.08, 0.19],
  ],
  loss: [
    ["bell", 0, 0.84, 0.22],
    ["bell", 0.22, 0.7, 0.2],
    ["bell", 0.44, 0.56, 0.19],
  ],
  end: [
    ["take", 0, 0.71, 0.56],
    ["move", 0.146, 0.63, 0.51],
  ],
  draw: [
    ["move", 0, 0.84, 0.48],
    ["bell", 0.085, 0.54, 0.16],
  ],
};
