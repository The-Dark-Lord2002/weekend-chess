// Socket.IO layer: live match rooms, chat, presence, notifications.
//
// Security model: every socket must authenticate with the JWT on connect.
// Move legality, turn order, clock values and results are decided exclusively
// by the GameManager — the socket layer only forwards authenticated intents.
// Reconnection: state is re-synced from the server on every (re)join, so a
// refreshed browser instantly continues the game with authoritative clocks.

import { Server as SocketServer } from 'socket.io';
import { verifyToken } from '../services/authService.js';
import { SOCKETS } from '../../../shared/constants.js';
import { moveSchema, chatSchema } from '../middleware/schemas.js';

export function attachSockets(httpServer, { repo, gameManager, config }) {
  const io = new SocketServer(httpServer, {
    cors: { origin: config.corsOrigins, credentials: true },
  });

  // userId -> Set(socketId) for presence
  const onlineSockets = new Map();

  function emitToUser(userId, event, payload) {
    for (const socketId of onlineSockets.get(userId) || []) {
      io.to(socketId).emit(event, payload);
    }
  }

  function broadcastToMatch(matchId, event, payload) {
    io.to(`match:${matchId}`).emit(event, payload);
  }

  async function notifyUser(userId, notification) {
    const note = await repo.addNotification({ userId, type: notification.type, title: notification.title, body: notification.body, link: notification.link });
    emitToUser(userId, 'notification:new', note);
  }

  // notify callback used by GameManager
  gameManager.notify = notifyUser;
  gameManager.broadcast = broadcastToMatch;
  gameManager.onMove = async (matchId, moveRow, game) => {
    broadcastToMatch(matchId, SOCKETS.MOVE_MADE, {
      ply: moveRow.plyNumber,
      san: moveRow.san,
      from: moveRow.from,
      to: moveRow.to,
      fen: moveRow.fen,
      clocks: { whiteMs: moveRow.whiteClockMs, blackMs: moveRow.blackClockMs },
      byUserId: moveRow.userId,
    });
    broadcastToMatch(matchId, SOCKETS.CLOCK, {
      whiteMs: moveRow.whiteClockMs,
      blackMs: moveRow.blackClockMs,
      running: true,
      turn: game.chess.turn(),
    });
  };
  gameManager.onGameOver = async (matchId, outcome, match) => {
    broadcastToMatch(matchId, SOCKETS.GAME_OVER, {
      matchId,
      result: outcome.result,
      endReason: outcome.endReason,
      winnerId: outcome.winnerId ?? null,
    });
    // final standings push so leaderboards update live
    io.to(`league:${match.leagueId}`).emit('standings:dirty', { leagueId: match.leagueId, seasonId: match.seasonId });
  };

  // Clock watchdog: every 500ms check live games for flags
  const clockTimer = setInterval(() => {
    for (const matchId of gameManager.games.keys()) {
      gameManager.checkClocks(matchId).catch(() => {});
    }
  }, config.clock.tickIntervalMs);
  clockTimer.unref();

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const payload = token && verifyToken(token);
    if (!payload) return next(new Error('unauthorized'));
    socket.data.userId = payload.sub;
    socket.data.username = payload.username;
    next();
  });

  io.on('connection', async (socket) => {
    const userId = socket.data.userId;
    const username = socket.data.username;

    // Presence tracking
    if (!onlineSockets.has(userId)) onlineSockets.set(userId, new Set());
    onlineSockets.get(userId).add(socket.id);
    const wasOnline = await repo.findUserById(userId);
    if (wasOnline && !wasOnline.isOnline) {
      await repo.updateUser(userId, { isOnline: true, lastSeenAt: new Date() });
    }
    socket.emit('presence:self', { userId, online: true });

    const joinedMatches = new Set();

    socket.on(SOCKETS.MATCH_JOIN, async (payload = {}, ack) => {
      try {
        const matchId = String(payload.matchId || '');
        const match = await repo.findMatch(matchId);
        if (!match) throw new Error('Match not found');
        const member = await repo.getMember(match.leagueId, userId);
        const isPlayer = userId === match.whiteId || userId === match.blackId;
        if (!isPlayer && (!member || member.status !== 'ACTIVE')) {
          throw new Error('This game belongs to a private league');
        }
        socket.join(`match:${matchId}`);
        socket.join(`league:${match.leagueId}`);
        joinedMatches.add(matchId);

        // If the match is due (or in progress) and still SCHEDULED, start it.
        if (isPlayer && match.status === 'SCHEDULED') {
          const due = Date.now() >= new Date(match.scheduledAt).getTime() - 15 * 60_000;
          if (due) {
            await gameManager.startMatch(matchId);
          }
        }

        const snapshot = await gameManager.snapshot(matchId, { forUserId: userId });
        const state = { ...snapshot, yourRole: isPlayer ? (userId === match.whiteId ? 'white' : 'black') : 'spectator' };
        socket.emit(SOCKETS.MATCH_STATE, state);
        if (typeof ack === 'function') ack({ ok: true, state });

        // Tell players about opponent presence
        const opponentId = isPlayer ? (userId === match.whiteId ? match.blackId : match.whiteId) : null;
        if (opponentId) {
          const oppOnline = onlineSockets.has(opponentId);
          socket.emit(SOCKETS.OPPONENT_STATUS, { userId: opponentId, online: oppOnline });
        }
      } catch (err) {
        socket.emit(SOCKETS.ERROR, { scope: 'match:join', message: err.message });
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on(SOCKETS.MATCH_LEAVE, (payload = {}) => {
      const matchId = String(payload.matchId || '');
      socket.leave(`match:${matchId}`);
      joinedMatches.delete(matchId);
    });

    socket.on(SOCKETS.MATCH_MOVE, async (payload = {}, ack) => {
      try {
        const parsed = moveSchema.safeParse(payload);
        if (!parsed.success) throw new Error('Invalid move payload');
        const user = await repo.findUserById(userId);
        if (!user) throw new Error('Account not found');
        const moveRow = await gameManager.applyMove(String(payload.matchId), user, parsed.data);
        if (typeof ack === 'function') ack({ ok: true, move: { ply: moveRow.plyNumber, san: moveRow.san } });
      } catch (err) {
        socket.emit(SOCKETS.MOVE_REJECTED, { matchId: payload.matchId, message: err.message });
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on(SOCKETS.MATCH_RESIGN, async (payload = {}) => {
      try {
        const user = await repo.findUserById(userId);
        await gameManager.resign(String(payload.matchId), user);
      } catch (err) {
        socket.emit(SOCKETS.ERROR, { scope: 'resign', message: err.message });
      }
    });

    socket.on(SOCKETS.DRAW_OFFER, async (payload = {}) => {
      try {
        const user = await repo.findUserById(userId);
        const { offeredTo } = await gameManager.offerDraw(String(payload.matchId), user);
        broadcastToMatch(String(payload.matchId), SOCKETS.DRAW_OFFERED, { byUserId: userId, toUserId: offeredTo });
      } catch (err) {
        socket.emit(SOCKETS.ERROR, { scope: 'draw:offer', message: err.message });
      }
    });

    socket.on(SOCKETS.DRAW_ACCEPT, async (payload = {}) => {
      try {
        const user = await repo.findUserById(userId);
        await gameManager.resolveDraw(String(payload.matchId), user, true);
        broadcastToMatch(String(payload.matchId), SOCKETS.DRAW_RESOLVED, { accepted: true });
      } catch (err) {
        socket.emit(SOCKETS.ERROR, { scope: 'draw:accept', message: err.message });
      }
    });

    socket.on(SOCKETS.DRAW_DECLINE, async (payload = {}) => {
      try {
        const user = await repo.findUserById(userId);
        await gameManager.resolveDraw(String(payload.matchId), user, false);
        broadcastToMatch(String(payload.matchId), SOCKETS.DRAW_RESOLVED, { accepted: false });
      } catch (err) {
        socket.emit(SOCKETS.ERROR, { scope: 'draw:decline', message: err.message });
      }
    });

    socket.on(SOCKETS.CHAT_SEND, async (payload = {}) => {
      try {
        const parsed = chatSchema.safeParse(payload);
        if (!parsed.success) throw new Error('Message must be 1-300 characters');
        const matchId = String(payload.matchId || '');
        const member = await repo.getMember((await repo.findMatch(matchId))?.leagueId, userId);
        if (!member) throw new Error('Not allowed');
        const msg = await repo.addMessage({ matchId, userId, text: parsed.data.text });
        broadcastToMatch(matchId, SOCKETS.CHAT_MESSAGE, { ...msg, username });
      } catch (err) {
        socket.emit(SOCKETS.ERROR, { scope: 'chat', message: err.message });
      }
    });

    socket.on('disconnect', async () => {
      const set = onlineSockets.get(userId);
      if (set) {
        set.delete(socket.id);
        if (!set.size) {
          onlineSockets.delete(userId);
          await repo.updateUser(userId, { isOnline: false, lastSeenAt: new Date() });
          for (const matchId of joinedMatches) {
            const match = await repo.findMatch(matchId);
            if (match) {
              const otherId = userId === match.whiteId ? match.blackId : match.whiteId;
              if (otherId) broadcastToMatch(matchId, SOCKETS.OPPONENT_STATUS, { userId, online: false });
            }
          }
        }
      }
    });
  });

  return { io, emitToUser, broadcastToMatch, notifyUser };
}
