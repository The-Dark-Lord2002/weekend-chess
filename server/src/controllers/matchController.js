// Match controller: schedule views, match detail with replay data, admin
// reschedule/forfeit actions, reschedule requests between players, PGN export.

import { asyncHandler, HttpError } from '../middleware/auth.js';
import { asDate, toPublicUser } from '../utilities/helpers.js';

export function createMatchController(repo, gameManager, notifier) {

  async function matchDetail(match, viewer) {
    const white = await repo.findUserById(match.whiteId);
    const black = await repo.findUserById(match.blackId);
    const [whiteP, blackP] = await Promise.all([
      repo.getProfile(match.whiteId),
      repo.getProfile(match.blackId),
    ]);
    const moves = await repo.listMoves(match.id);
    const league = await repo.findLeague(match.leagueId);
    const snapshot = match.status === 'IN_PROGRESS' || match.status === 'SCHEDULED'
      ? await gameManager.snapshot(match.id)
      : null;
    const messages = await repo.listMessages(match.id);
    const decoratedMessages = [];
    for (const m of messages) {
      const author = await repo.findUserById(m.userId);
      decoratedMessages.push({ ...m, username: author?.username });
    }
    return {
      match,
      league,
      white: white ? { ...toPublicUser(white), rating: whiteP?.rating ?? 1200 } : null,
      black: black ? { ...toPublicUser(black), rating: blackP?.rating ?? 1200 } : null,
      moves,
      snapshot,
      messages: decoratedMessages,
      viewerIsPlayer: viewer ? viewer.id === match.whiteId || viewer.id === match.blackId : false,
    };
  }

  return {
    detail: asyncHandler(async (req, res) => {
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      // Only league members (and the two players) can view a private league game.
      const member = await repo.getMember(match.leagueId, req.user.id);
      if (!member || (member.status !== 'ACTIVE' && member.status !== 'PENDING')) {
        if (req.user.id !== match.whiteId && req.user.id !== match.blackId) {
          throw new HttpError(403, 'This game belongs to a private league');
        }
      }
      res.json(await matchDetail(match, req.user));
    }),

    detailPublic: asyncHandler(async (req, res) => {
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      res.json(await matchDetail(match, req.user));
    }),

    listForUser: asyncHandler(async (req, res) => {
      const upcoming = await repo.upcomingMatchesForUser(req.user.id, 20);
      const recent = await repo.recentCompletedForUser(req.user.id, 20);
      const decorate = async (m) => {
        const oppId = m.whiteId === req.user.id ? m.blackId : m.whiteId;
        const opp = await repo.findUserById(oppId);
        const oppProfile = await repo.getProfile(oppId);
        return {
          ...m,
          opponent: opp ? { ...toPublicUser(opp), rating: oppProfile?.rating ?? 1200 } : null,
          myColor: m.whiteId === req.user.id ? 'white' : 'black',
        };
      };
      res.json({
        upcoming: await Promise.all(upcoming.map(decorate)),
        recent: await Promise.all(recent.map(decorate)),
      });
    }),

    // Player-initiated reschedule request (needs opponent approval)
    requestReschedule: asyncHandler(async (req, res) => {
      const { proposedAt, reason } = req.body;
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      if (match.status !== 'SCHEDULED') throw new HttpError(409, 'Only scheduled matches can be rescheduled');
      if (req.user.id !== match.whiteId && req.user.id !== match.blackId) {
        throw new HttpError(403, 'Only the players can request a reschedule');
      }
      const when = asDate(proposedAt);
      if (Number.isNaN(when.getTime())) throw new HttpError(400, 'Invalid proposed date/time');
      const day = when.getDay();
      if (day !== 5 && day !== 6 && day !== 0) {
        throw new HttpError(400, 'Rescheduled matches must stay on a weekend day (Fri/Sat/Sun)');
      }
      const responderId = req.user.id === match.whiteId ? match.blackId : match.whiteId;
      const request = await repo.createRescheduleRequest({
        matchId: match.id,
        requesterId: req.user.id,
        responderId,
        proposedAt: when,
        reason: reason?.slice(0, 280),
      });
      await notifier(responderId, {
        type: 'RESCHEDULE_REQUEST',
        title: 'Reschedule request',
        body: `${req.user.username} asks to move your match to ${when.toLocaleString()}.`,
        link: `/game/${match.id}`,
      });
      res.status(201).json({ request });
    }),

    respondReschedule: asyncHandler(async (req, res) => {
      const { requestId, approve } = req.body;
      const request = await repo.findRescheduleRequest(requestId);
      if (!request) throw new HttpError(404, 'Reschedule request not found');
      if (request.responderId !== req.user.id) throw new HttpError(403, 'Only the opponent can respond');
      if (request.status !== 'PENDING') throw new HttpError(409, 'Request already resolved');
      await repo.updateReschedule(requestId, { status: approve ? 'APPROVED' : 'REJECTED' });
      if (approve) {
        await repo.updateMatch(request.matchId, { scheduledAt: asDate(request.proposedAt) });
        const match = await repo.findMatch(request.matchId);
        for (const pid of [match.whiteId, match.blackId]) {
          await notifier(pid, {
            type: 'MATCH_SCHEDULED',
            title: 'Match rescheduled',
            body: `New time: ${new Date(request.proposedAt).toLocaleString()}.`,
            link: `/game/${match.id}`,
          });
        }
      } else {
        await notifier(request.requesterId, {
          type: 'RESCHEDULE_REQUEST',
          title: 'Reschedule declined',
          body: 'Your opponent declined the new time.',
          link: `/game/${request.matchId}`,
        });
      }
      res.json({ ok: true, approved: approve });
    }),

    pendingReschedules: asyncHandler(async (req, res) => {
      const reqs = await repo.pendingReschedulesForUser(req.user.id);
      res.json({ requests: reqs });
    }),

    // ── Admin actions ─────────────────────────────────────────────────
    adminReschedule: asyncHandler(async (req, res) => {
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      const member = await repo.getMember(match.leagueId, req.user.id);
      if (!member || member.role !== 'ADMIN') throw new HttpError(403, 'Admin privileges required');
      if (match.status !== 'SCHEDULED') throw new HttpError(409, 'Only scheduled matches can be moved');
      const when = asDate(req.body.scheduledAt);
      if (Number.isNaN(when.getTime())) throw new HttpError(400, 'Invalid date/time');
      await repo.updateMatch(match.id, { scheduledAt: when });
      for (const pid of [match.whiteId, match.blackId]) {
        await notifier(pid, {
          type: 'MATCH_SCHEDULED',
          title: 'Match rescheduled by admin',
          body: `New time: ${when.toLocaleString()}.`,
          link: `/game/${match.id}`,
        });
      }
      res.json({ match: await repo.findMatch(match.id) });
    }),

    adminForfeit: asyncHandler(async (req, res) => {
      const { winnerId } = req.body; // null = double forfeit
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      const member = await repo.getMember(match.leagueId, req.user.id);
      if (!member || member.role !== 'ADMIN') throw new HttpError(403, 'Admin privileges required');
      if (match.status === 'COMPLETED' || match.status === 'FORFEITED') {
        throw new HttpError(409, 'Match already finished');
      }
      if (match.status === 'IN_PROGRESS') {
        const result = winnerId === match.whiteId ? 'WHITE_WIN' : winnerId === match.blackId ? 'BLACK_WIN' : 'DRAW';
        await gameManager.finalize(match.id, { result, endReason: 'ADMIN_FORFEIT', winnerId: winnerId ?? null });
      } else {
        const result = winnerId === match.whiteId ? 'WHITE_WIN' : winnerId === match.blackId ? 'BLACK_WIN' : null;
        await repo.updateMatch(match.id, {
          status: result ? 'COMPLETED' : 'FORFEITED',
          result,
          endReason: 'ADMIN_FORFEIT',
          winnerId: winnerId ?? null,
          endedAt: new Date(),
        });
      }
      res.json({ match: await repo.findMatch(match.id) });
    }),

    // Post-game: player confirms admin-forfeited SCHEDULED result counts for standings
    pgn: asyncHandler(async (req, res) => {
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      const moves = await repo.listMoves(match.id);
      if (!match.pgn && moves.length) {
        // Rebuild on demand if missing
        const { buildPgn, resultTag } = await import('../utilities/pgn.js');
        const white = await repo.findUserById(match.whiteId);
        const black = await repo.findUserById(match.blackId);
        const pgn = buildPgn(moves,
          { white: { username: white?.username || '?', rating: (await repo.getProfile(match.whiteId))?.rating }, black: { username: black?.username || '?', rating: (await repo.getProfile(match.blackId))?.rating } },
          { event: 'Weekend Chess League', site: 'weekendchessleague.app', date: (match.startedAt || match.scheduledAt).toISOString().slice(0, 10).replace(/-/g, '.'), round: String(match.roundNumber), resultTag: resultTag(match.result), timeControl: match.timeControl, termination: match.endReason || 'unterminated' });
        await repo.updateMatch(match.id, { pgn });
        return res.type('application/x-chess-pgn').send(pgn);
      }
      if (!match.pgn) throw new HttpError(404, 'No PGN available for this match');
      res.type('application/x-chess-pgn').send(match.pgn);
    }),

    // Start the live game (either player or admin can trigger when due)
    start: asyncHandler(async (req, res) => {
      const match = await repo.findMatch(req.params.matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      const isPlayer = req.user.id === match.whiteId || req.user.id === match.blackId;
      const member = await repo.getMember(match.leagueId, req.user.id);
      const isAdmin = member?.role === 'ADMIN';
      if (!isPlayer && !isAdmin) throw new HttpError(403, 'Not allowed');
      const now = new Date();
      const due = now >= new Date(new Date(match.scheduledAt).getTime() - 15 * 60_000); // 15-min grace window
      if (!due && !isAdmin) throw new HttpError(409, 'Match has not started yet');
      if (match.status !== 'SCHEDULED') {
        return res.json({ match, alreadyStarted: true });
      }
      const game = await gameManager.startMatch(match.id);
      res.json({ match: await repo.findMatch(match.id), started: true, snapshot: await gameManager.snapshot(match.id) });
    }),
  };
}
