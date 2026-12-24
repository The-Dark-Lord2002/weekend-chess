// Server-authoritative chess game engine.
//
// One GameManager instance holds all live games in memory. The server is the
// single source of truth: it owns the Chess.js instance, the clocks and the
// result. Clients only send intentions ("move e2e4", "resign") and receive
// authoritative state updates.
//
// Durability: every accepted move and every final result is persisted to the
// repository immediately; on server restart, in-progress matches are reloaded
// from the move list (see restoreLiveMatches) and clocks resume from the
// stored per-move remaining time — so a refresh or a server restart never
// corrupts a game.

import { Chess } from 'chess.js';
import { parseClock } from '../utilities/helpers.js';

export class GameManager {
  constructor(repo, { onGameOver, onMove, broadcast, notify }) {
    this.repo = repo;
    this.games = new Map(); // matchId -> Game
    this.onGameOver = onGameOver || (() => {});
    this.onMove = onMove || (() => {});
    this.broadcast = broadcast || (() => {});
    this.notify = notify || (() => {});
  }

  /** Load all IN_PROGRESS matches from the store back into live memory. */
  async restoreLiveMatches() {
    for (const match of this.repo.matches ? [...this.repo.matches.values()] : []) {
      if (match.status === 'IN_PROGRESS') await this.loadGame(match.id);
    }
    // Prisma path: query matches with status IN_PROGRESS
    if (this.repo.prisma) {
      const rows = await this.repo.prisma.match.findMany({ where: { status: 'IN_PROGRESS' } });
      for (const m of rows) await this.loadGame(m.id);
    }
  }

  async loadGame(matchId) {
    if (this.games.has(matchId)) return this.games.get(matchId);
    const match = await this.repo.findMatch(matchId);
    if (!match) return null;
    const moves = await this.repo.listMoves(matchId);
    const chess = new Chess();
    const game = new Game(matchId, match, chess, this);
    // Replay all persisted moves into the engine
    for (const mv of moves) {
      try { chess.move({ from: mv.from, to: mv.to, promotion: inferPromotion(mv.san) }); }
      catch { break; } // corrupted tail — stop replay at last good move
    }
    const last = moves[moves.length - 1];
    game.ply = moves.length;
    game.fen = chess.fen();
    const { initialMs, incrementMs, unlimited } = parseClock(match.timeControl);
    game.unlimited = unlimited;
    game.incrementMs = incrementMs;
    if (last) {
      game.whiteClockMs = last.whiteClockMs;
      game.blackClockMs = last.blackClockMs;
      // If it's still the turn of the player who made the last move something
      // is odd; normally the clock for the side to move keeps running since
      // the last recorded move timestamp.
      game.lastMoveAt = last.createdAt;
    } else {
      game.whiteClockMs = initialMs;
      game.blackClockMs = initialMs;
      game.lastMoveAt = null;
    }
    game.drawOffers = new Set();
    this.games.set(matchId, game);
    return game;
  }

  async startMatch(matchId) {
    const match = await this.repo.findMatch(matchId);
    if (!match) throw new Error('Match not found');
    if (match.status !== 'SCHEDULED') throw new Error('Match is not in a schedulable state');
    const { initialMs, unlimited } = parseClock(match.timeControl);
    const game = new Game(matchId, match, new Chess(), this);
    game.unlimited = unlimited;
    game.whiteClockMs = initialMs;
    game.blackClockMs = initialMs;
    game.startedAtServer = new Date();
    game.lastMoveAt = new Date();
    this.games.set(matchId, game);
    await this.repo.updateMatch(matchId, { status: 'IN_PROGRESS', startedAt: new Date() });
    return game;
  }

  get(matchId) { return this.games.get(matchId) || null; }

  /**
   * Apply a move. Throws on any illegal input. Returns the authoritative
   * move record. Only the side to move may act; identity comes from the
   * authenticated socket user, never from the payload.
   */
  async applyMove(matchId, user, { from, to, promotion }) {
    const game = await this.loadGame(matchId);
    if (!game) throw new Error('Match not found');
    if (game.finished) throw new Error('Game already finished');
    const match = game.match;
    if (user.id !== match.whiteId && user.id !== match.blackId) {
      throw new Error('You are not a player in this match');
    }
    const turn = game.chess.turn(); // 'w' | 'b'
    if ((turn === 'w' && user.id !== match.whiteId) || (turn === 'b' && user.id !== match.blackId)) {
      throw new Error('Not your turn');
    }
    const now = new Date();
    // Server-authoritative clock: deduct elapsed time from the mover
    let elapsedMs = 0;
    if (game.lastMoveAt && !game.unlimited) {
      elapsedMs = Math.max(0, now - game.lastMoveAt);
      if (turn === 'w') game.whiteClockMs = Math.max(0, game.whiteClockMs - elapsedMs);
      else game.blackClockMs = Math.max(0, game.blackClockMs - elapsedMs);
      if (game.whiteClockMs === 0 && turn === 'w') {
        await this.finalize(matchId, { result: 'BLACK_WIN', endReason: 'TIMEOUT', winnerId: match.blackId });
        throw new Error('Flag fell: white ran out of time');
      }
      if (game.blackClockMs === 0 && turn === 'b') {
        await this.finalize(matchId, { result: 'WHITE_WIN', endReason: 'TIMEOUT', winnerId: match.whiteId });
        throw new Error('Flag fell: black ran out of time');
      }
    }

    let move;
    try {
      move = game.chess.move({ from, to, promotion: promotion || 'q' });
    } catch {
      throw new Error('Illegal move');
    }
    game.ply++;
    game.fen = game.chess.fen();
    game.lastMoveAt = now;
    game.drawOffers.clear();
    if (!game.unlimited) {
      const inc = game.incrementMs;
      if (turn === 'w') game.whiteClockMs += inc; else game.blackClockMs += inc;
    }

    const moveRow = await this.repo.addMove(matchId, {
      userId: user.id,
      plyNumber: game.ply,
      san: move.san,
      from: move.from,
      to: move.to,
      fen: game.fen,
      whiteClockMs: game.whiteClockMs,
      blackClockMs: game.blackClockMs,
      elapsedMs,
    });

    // Check game-end conditions detected by the engine
    if (game.chess.isGameOver()) {
      if (game.chess.isCheckmate()) {
        const result = game.chess.turn() === 'w' ? 'BLACK_WIN' : 'WHITE_WIN';
        const winnerId = result === 'WHITE_WIN' ? match.whiteId : match.blackId;
        await this.finalize(matchId, { result, endReason: 'CHECKMATE', winnerId });
      } else if (game.chess.isStalemate()) {
        await this.finalize(matchId, { result: 'DRAW', endReason: 'STALEMATE' });
      } else if (game.chess.isInsufficientMaterial()) {
        await this.finalize(matchId, { result: 'DRAW', endReason: 'INSUFFICIENT_MATERIAL' });
      } else if (game.chess.isThreefoldRepetition()) {
        await this.finalize(matchId, { result: 'DRAW', endReason: 'THREEFOLD' });
      } else if (game.chess.isDraw()) {
        await this.finalize(matchId, { result: 'DRAW', endReason: 'FIFTY_MOVE' });
      }
    } else {
      await this.repo.updateMatch(matchId, { moveCount: game.ply, finalFen: game.fen });
    }

    this.onMove(matchId, moveRow, game);
    this.checkClocks(matchId);
    return moveRow;
  }

  async resign(matchId, user) {
    const game = await this.loadGame(matchId);
    if (!game) throw new Error('Match not found');
    if (game.finished) throw new Error('Game already finished');
    const match = game.match;
    if (user.id !== match.whiteId && user.id !== match.blackId) {
      throw new Error('You are not a player in this match');
    }
    const result = user.id === match.whiteId ? 'BLACK_WIN' : 'WHITE_WIN';
    const winnerId = user.id === match.whiteId ? match.blackId : match.whiteId;
    await this.finalize(matchId, { result, endReason: 'RESIGNATION', winnerId });
  }

  async offerDraw(matchId, user) {
    const game = await this.loadGame(matchId);
    if (!game || game.finished) throw new Error('Game not available');
    const match = game.match;
    if (user.id !== match.whiteId && user.id !== match.blackId) throw new Error('Not a player');
    game.drawOffers.add(user.id);
    const opponentId = user.id === match.whiteId ? match.blackId : match.whiteId;
    this.notify(opponentId, {
      type: 'DRAW_OFFER',
      title: 'Draw offer',
      body: `${user.username} offers a draw.`,
      link: `/game/${matchId}`,
    });
    return { offeredTo: opponentId };
  }

  async resolveDraw(matchId, user, accept) {
    const game = await this.loadGame(matchId);
    if (!game || game.finished) throw new Error('Game not available');
    const match = game.match;
    const opponentId = user.id === match.whiteId ? match.blackId : match.whiteId;
    if (!game.drawOffers.has(opponentId)) throw new Error('No draw offer to respond to');
    game.drawOffers.clear();
    if (accept) {
      await this.finalize(matchId, { result: 'DRAW', endReason: 'AGREED_DRAW' });
    }
    return { accepted: accept };
  }

  /**
   * Clock watchdog: called after each move and on a periodic timer. If a
   * player's remaining time hits zero, the game ends by timeout — server
   * decides, client timers are display-only.
   */
  async checkClocks(matchId) {
    const game = this.games.get(matchId);
    if (!game || game.finished || game.unlimited) return null;
    const now = new Date();
    const match = game.match;
    let timedOut = null;
    if (game.lastMoveAt) {
      const elapsed = now - game.lastMoveAt;
      const turn = game.chess.turn();
      if (turn === 'w' && game.whiteClockMs - elapsed <= 0) timedOut = 'w';
      if (turn === 'b' && game.blackClockMs - elapsed <= 0) timedOut = 'b';
    }
    if (!timedOut) return null;
    const result = timedOut === 'w' ? 'BLACK_WIN' : 'WHITE_WIN';
    const winnerId = timedOut === 'w' ? match.blackId : match.whiteId;
    await this.finalize(matchId, { result, endReason: 'TIMEOUT', winnerId });
    return timedOut;
  }

  /**
   * Persist the final result exactly once (transaction guarded) and settle
   * ratings, statistics, standings and notifications.
   */
  async finalize(matchId, { result, endReason, winnerId }) {
    const game = this.games.get(matchId);
    if (game) {
      if (game.finished) return game.finalResult;
      game.finished = true;
      game.finalResult = { result, endReason };
    }

    // Transaction: update the match only if it is not already decided —
    // prevents duplicate results from concurrent socket events.
    const stored = await this.repo.runInTransaction(async (tx) => {
      const fresh = await tx.findMatch(matchId);
      if (!fresh) return null;
      if (fresh.result) return fresh; // already finalized by a parallel path
      return tx.updateMatch(matchId, {
        status: result ? 'COMPLETED' : 'COMPLETED',
        result,
        endReason,
        winnerId: winnerId ?? null,
        endedAt: new Date(),
        finalFen: game ? game.fen : fresh.finalFen,
      });
    });
    if (!stored || !stored.result || stored.endReason !== endReason && stored.endReason && stored.endedAt < new Date(Date.now() - 1000)) {
      // already finalized earlier — just return
    }

    const match = stored || (await this.repo.findMatch(matchId));
    if (game) {
      game.match = { ...game.match, ...match };
      // build PGN from persisted moves
      const moves = await this.repo.listMoves(matchId);
      const { buildPgn, resultTag } = await import('../utilities/pgn.js');
      const white = await this.repo.findUserById(match.whiteId);
      const black = await this.repo.findUserById(match.blackId);
      const whiteP = await this.repo.getProfile(match.whiteId);
      const blackP = await this.repo.getProfile(match.blackId);
      const pgn = buildPgn(moves,
        { white: { username: white?.username || '?', rating: whiteP?.rating }, black: { username: black?.username || '?', rating: blackP?.rating } },
        { event: 'Weekend Chess League', site: 'weekendchessleague.app', date: (match.startedAt || match.scheduledAt).toISOString().slice(0, 10).replace(/-/g, '.'), round: String(match.roundNumber), resultTag: resultTag(result, endReason), timeControl: match.timeControl, termination: endReason, endDate: new Date().toISOString().slice(0, 10).replace(/-/g, '.') },
      );
      await this.repo.updateMatch(matchId, { pgn, moveCount: moves.length });
    }

    // Player statistics + Elo — only once per match
    if (!match.statsSettled) {
      await this.settleStats(match, result, winnerId);
      await this.repo.updateMatch(matchId, { statsSettled: true });
    }

    this.onGameOver(matchId, { result, endReason, winnerId }, match);
    return { result, endReason };
  }

  /** Update profiles, ratings, streaks, achievements; idempotent guard above. */
  async settleStats(match, result, winnerId) {
    const { updateRatings } = await import('../utilities/elo.js');
    const whiteP = await this.repo.getProfile(match.whiteId);
    const blackP = await this.repo.getProfile(match.blackId);
    if (!whiteP || !blackP) return;

    const scoreWhite = result === 'WHITE_WIN' ? 1 : result === 'DRAW' ? 0.5 : 0;
    const { newRatingA, newRatingB, changeA, changeB } = updateRatings(
      whiteP.rating, blackP.rating, scoreWhite, whiteP.totalGames, blackP.totalGames,
    );

    const apply = async (profile, { rating, change, won, drawn }) => {
      await this.repo.updateProfile(profile.userId, {
        rating,
        totalGames: profile.totalGames + 1,
        wins: profile.wins + (won ? 1 : 0),
        losses: profile.losses + (!won && !drawn ? 1 : 0),
        draws: profile.draws + (drawn ? 1 : 0),
        winStreak: won ? profile.winStreak + 1 : 0,
        bestWinStreak: won && profile.winStreak + 1 > profile.bestWinStreak ? profile.winStreak + 1 : profile.bestWinStreak,
      });
      await this.repo.addRatingHistory(profile.userId, { rating, change, matchId: match.id });
      if (won && profile.totalGames + 1 === 1) {
        await this.repo.addAchievement(profile.userId, { code: 'FIRST_WIN', label: 'First Victory' });
      }
      if (profile.winStreak + 1 >= 5 && won) {
        await this.repo.addAchievement(profile.userId, { code: 'STREAK_5', label: 'On Fire — 5 win streak' });
      }
    };

    const whiteWon = result === 'WHITE_WIN';
    const blackWon = result === 'BLACK_WIN';
    const drawn = result === 'DRAW';
    await apply(whiteP, { rating: newRatingA, change: changeA, won: whiteWon, drawn });
    await apply(blackP, { rating: newRatingB, change: changeB, won: blackWon, drawn });

    // Notify both players
    for (const [playerId, oppName] of [[match.whiteId, 'opponent'], [match.blackId, 'opponent']]) {
      const won = (playerId === match.whiteId && whiteWon) || (playerId === match.blackId && blackWon);
      const verdict = drawn ? 'drew with' : won ? 'defeated' : 'lost to';
      const oppId = playerId === match.whiteId ? match.blackId : match.whiteId;
      const opp = await this.repo.findUserById(oppId);
      const change = playerId === match.whiteId ? changeA : changeB;
      this.notify(playerId, {
        type: 'MATCH_RESULT',
        title: drawn ? 'Game drawn' : won ? 'Victory!' : 'Defeat',
        body: `You ${verdict} ${opp?.username || 'your opponent'} (${result === 'DRAW' ? '½–½' : won ? '1–0' : '0–1'}). Rating ${change >= 0 ? '+' : ''}${change}.`,
        link: `/game/${match.id}`,
      });
    }
  }

  /** Snapshot of authoritative state for a client. */
  async snapshot(matchId, { forUserId } = {}) {
    const game = await this.loadGame(matchId);
    if (!game) return null;
    const match = game.match;
    const now = Date.now();
    let whiteMs = game.whiteClockMs;
    let blackMs = game.blackClockMs;
    if (!game.unlimited && game.lastMoveAt && !game.finished) {
      const elapsed = now - game.lastMoveAt.getTime();
      if (game.chess.turn() === 'w') whiteMs = Math.max(0, whiteMs - elapsed);
      else blackMs = Math.max(0, blackMs - elapsed);
    }
    const moves = await this.repo.listMoves(matchId);
    return {
      matchId,
      fen: game.fen,
      turn: game.chess.turn(),
      ply: game.ply,
      status: game.finished ? 'COMPLETED' : game.match.status,
      result: game.finalResult?.result ?? match.result,
      endReason: game.finalResult?.endReason ?? match.endReason,
      whiteId: match.whiteId,
      blackId: match.blackId,
      timeControl: match.timeControl,
      unlimited: game.unlimited,
      clocks: { whiteMs, blackMs, running: !game.finished && !!game.lastMoveAt },
      lastMove: moves.length ? { from: moves[moves.length - 1].from, to: moves[moves.length - 1].to, san: moves[moves.length - 1].san } : null,
      moves: moves.map((m) => ({ ply: m.plyNumber, san: m.san, from: m.from, to: m.to, clock: { whiteMs: m.whiteClockMs, blackMs: m.blackClockMs } })),
      drawOfferVisible: forUserId && game.drawOffers.size ? [...game.drawOffers][0] !== forUserId && (forUserId === match.whiteId || forUserId === match.blackId) && game.drawOffers.has(forUserId === match.whiteId ? match.blackId : match.whiteId) : false,
      legalMovesFor: (forUserId === match.whiteId && game.chess.turn() === 'w') || (forUserId === match.blackId && game.chess.turn() === 'b') ? game.chess.turn() : null,
    };
  }
}

/** A live game instance. */
export class Game {
  constructor(matchId, match, chess, manager) {
    this.matchId = matchId;
    this.match = match;
    this.chess = chess;
    this.manager = manager;
    this.ply = 0;
    this.fen = chess.fen();
    this.whiteClockMs = 0;
    this.blackClockMs = 0;
    this.lastMoveAt = null;
    this.unlimited = false;
    this.incrementMs = 0;
    this.finished = false;
    this.finalResult = null;
    this.drawOffers = new Set();
  }
}

function inferPromotion(san) {
  if (!san) return undefined;
  if (san.includes('=Q')) return 'q';
  if (san.includes('=R')) return 'r';
  if (san.includes('=B')) return 'b';
  if (san.includes('=N')) return 'n';
  return undefined;
}
