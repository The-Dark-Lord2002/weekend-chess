// User + notification controllers.

import { asyncHandler, HttpError } from '../middleware/auth.js';
import { toPublicUser } from '../utilities/helpers.js';

export function createUserController(repo) {
  return {
    profile: asyncHandler(async (req, res) => {
      const user = await repo.findUserByUsername(req.params.username);
      if (!user) throw new HttpError(404, 'Player not found');
      const profile = await repo.getProfile(user.id);
      const ratingHistory = await repo.getRatingHistory(user.id, 60);
      const achievements = await repo.getAchievements(user.id);
      const recent = await repo.recentCompletedForUser(user.id, 20);
      const upcoming = await repo.upcomingMatchesForUser(user.id, 10);
      const decorate = async (m) => {
        const oppId = m.whiteId === user.id ? m.blackId : m.whiteId;
        const opp = await repo.findUserById(oppId);
        return {
          ...m,
          opponent: opp ? { id: opp.id, username: opp.username, avatarUrl: opp.avatarUrl } : null,
          myColor: m.whiteId === user.id ? 'white' : 'black',
        };
      };
      res.json({
        user: toPublicUser(user),
        profile,
        ratingHistory,
        achievements,
        recent: await Promise.all(recent.map(decorate)),
        upcoming: await Promise.all(upcoming.map(decorate)),
      });
    }),

    leaderboard: asyncHandler(async (req, res) => {
      const profiles = await repo.topPlayers(50);
      const rows = [];
      for (const p of profiles) {
        if (!p.totalGames) continue;
        const u = await repo.findUserById(p.userId);
        if (!u) continue;
        rows.push({
          userId: u.id,
          username: u.username,
          avatarUrl: u.avatarUrl,
          rating: p.rating,
          peakRating: p.peakRating,
          totalGames: p.totalGames,
          wins: p.wins,
          losses: p.losses,
          draws: p.draws,
          winRate: p.totalGames ? +(p.wins / p.totalGames).toFixed(3) : 0,
          championships: p.championships,
          bestWinStreak: p.bestWinStreak,
        });
      }
      res.json({ leaderboard: rows });
    }),

    search: asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').slice(0, 40);
      const users = await repo.searchUsers(q, 10);
      res.json({ users: users.map(toPublicUser) });
    }),
  };
}

export function createNotificationController(repo) {
  return {
    list: asyncHandler(async (req, res) => {
      const notes = await repo.listNotifications(req.user.id, 50);
      res.json({ notifications: notes, unread: notes.filter((n) => !n.read).length });
    }),

    markRead: asyncHandler(async (req, res) => {
      const { ids } = req.body || {};
      await repo.markNotificationsRead(req.user.id, Array.isArray(ids) ? ids : null);
      res.json({ ok: true });
    }),
  };
}
