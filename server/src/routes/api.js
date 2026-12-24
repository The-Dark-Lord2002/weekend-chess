// REST API routes. All /api routes are versionless under /api.

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth, loadUser, requireLeagueMember, requireLeagueAdmin, validate } from '../middleware/auth.js';
import * as schemas from '../middleware/schemas.js';
import { config } from '../config.js';

export function createApiRouter({ repo, controllers, gameManager }) {
  const router = Router();

  const generalLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests — please slow down.' },
  });
  const authLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.authMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts — try again in a few minutes.' },
  });

  router.use(generalLimiter);

  const auth = controllers.auth;
  const leagues = controllers.leagues;
  const matches = controllers.match;
  const users = controllers.users;
  const notifications = controllers.notifications;

  // ── Auth ────────────────────────────────────────────────────────────
  router.post('/auth/register', authLimiter, validate(schemas.registerSchema), auth.register);
  router.post('/auth/login', authLimiter, validate(schemas.loginSchema), auth.login);
  router.post('/auth/forgot-password', authLimiter, validate(schemas.forgotSchema), auth.forgotPassword);
  router.post('/auth/reset-password', authLimiter, validate(schemas.resetSchema), auth.resetPassword);

  // ── Me (authenticated) ──────────────────────────────────────────────
  router.get('/me', requireAuth, loadUser(repo), auth.me);
  router.post('/auth/logout', requireAuth, loadUser(repo), auth.logout);
  router.patch('/me/profile', requireAuth, loadUser(repo), validate(schemas.profilePatchSchema), auth.updateProfile);

  // ── Notifications ───────────────────────────────────────────────────
  router.get('/notifications', requireAuth, loadUser(repo), notifications.list);
  router.post('/notifications/read', requireAuth, loadUser(repo), validate(schemas.markReadSchema), notifications.markRead);

  // ── Leagues ─────────────────────────────────────────────────────────
  router.post('/leagues', requireAuth, loadUser(repo), validate(schemas.leagueCreateSchema), leagues.create);
  router.get('/leagues', requireAuth, loadUser(repo), leagues.listMine);
  router.get('/leagues/code/:code', requireAuth, loadUser(repo), leagues.getByCode);
  router.post('/leagues/join', requireAuth, loadUser(repo), validate(schemas.joinSchema), leagues.join);

  router.get('/leagues/:leagueId', requireAuth, loadUser(repo), leagues.detail);

  // League admin actions
  const adminGuard = [requireAuth, loadUser(repo), requireLeagueAdmin(repo)];
  router.patch('/leagues/:leagueId', ...adminGuard, validate(schemas.leagueUpdateSchema), leagues.update);
  router.post('/leagues/:leagueId/invite', ...adminGuard, validate(schemas.inviteSchema), leagues.invite);
  router.get('/leagues/:leagueId/invitations', ...adminGuard, leagues.listInvitations);
  router.delete('/leagues/:leagueId/members/:userId', ...adminGuard, leagues.removeMember);
  router.post('/leagues/:leagueId/season', ...adminGuard, validate(schemas.startSeasonSchema), leagues.startSeason);
  router.post('/leagues/:leagueId/season/complete', ...adminGuard, leagues.completeSeason);
  router.get('/leagues/:leagueId/seasons/history', requireAuth, loadUser(repo), leagues.history);

  // League member actions
  const memberGuard = [requireAuth, loadUser(repo), requireLeagueMember(repo)];
  router.get('/leagues/:leagueId/standings', requireAuth, loadUser(repo), leagues.seasonStandings);
  router.post('/leagues/:leagueId/leave', requireAuth, loadUser(repo), leagues.leave);

  // ── Matches ─────────────────────────────────────────────────────────
  router.get('/matches', requireAuth, loadUser(repo), matches.listForUser);
  router.get('/matches/:matchId', requireAuth, loadUser(repo), matches.detail);
  router.get('/matches/:matchId/pgn', requireAuth, loadUser(repo), matches.pgn);
  router.post('/matches/:matchId/start', requireAuth, loadUser(repo), matches.start);
  router.post('/matches/:matchId/reschedule', requireAuth, loadUser(repo), validate(schemas.rescheduleRequestSchema), matches.requestReschedule);
  router.post('/matches/:matchId/reschedule/respond', requireAuth, loadUser(repo), validate(schemas.rescheduleRespondSchema), matches.respondReschedule);
  router.get('/reschedules/pending', requireAuth, loadUser(repo), matches.pendingReschedules);
  router.post('/matches/:matchId/admin-reschedule', requireAuth, loadUser(repo), validate(schemas.adminRescheduleSchema), matches.adminReschedule);
  router.post('/matches/:matchId/admin-forfeit', requireAuth, loadUser(repo), validate(schemas.adminForfeitSchema), matches.adminForfeit);

  // ── Users / global leaderboard ──────────────────────────────────────
  router.get('/users/leaderboard', requireAuth, loadUser(repo), users.leaderboard);
  router.get('/users/search', requireAuth, loadUser(repo), users.search);
  router.get('/users/:username', requireAuth, loadUser(repo), users.profile);

  // ── Health ──────────────────────────────────────────────────────────
  router.get('/health', (_req, res) => res.json({
    ok: true,
    uptime: process.uptime(),
    storage: config.usePrisma ? 'postgres' : 'memory',
  }));

  return router;
}
