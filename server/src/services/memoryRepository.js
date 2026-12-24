// In-memory repository implementing the same interface as prismaRepository.
// Used when DATABASE_URL is not configured (local dev, tests) — data resets on
// server restart. Every method matches prismaRepository's signature.

import crypto from 'node:crypto';

const uid = () => crypto.randomBytes(12).toString('hex');

export class MemoryRepository {
  constructor() {
    this.users = new Map();
    this.profiles = new Map();
    this.leagues = new Map();
    this.members = new Map();
    this.invitations = new Map();
    this.seasons = new Map();
    this.rounds = new Map();
    this.matches = new Map();
    this.moves = new Map(); // matchId -> [move]
    this.reschedules = new Map();
    this.notifications = new Map(); // userId -> [note]
    this.messages = new Map(); // matchId -> [msg]
    this.ratingHistory = new Map(); // userId -> [entry]
    this.achievements = new Map(); // userId -> [ach]
  }

  // ── Users ─────────────────────────────────────────────────────────
  async createUser({ email, username, passwordHash, avatarUrl }) {
    if ([...this.users.values()].some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw Object.assign(new Error('Email already in use'), { code: 'EMAIL_TAKEN' });
    }
    if ([...this.users.values()].some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      throw Object.assign(new Error('Username already taken'), { code: 'USERNAME_TAKEN' });
    }
    const now = new Date();
    const user = {
      id: uid(), email: email.toLowerCase(), username, passwordHash,
      role: 'USER', avatarUrl: avatarUrl ?? null, isOnline: false,
      lastSeenAt: now, resetTokenHash: null, resetTokenExp: null,
      createdAt: now, updatedAt: now,
    };
    this.users.set(user.id, user);
    const profile = {
      id: uid(), userId: user.id, bio: null, country: null,
      rating: 1200, peakRating: 1200, totalGames: 0, wins: 0, losses: 0,
      draws: 0, winStreak: 0, bestWinStreak: 0, championships: 0,
    };
    this.profiles.set(user.id, profile);
    return user;
  }

  async findUserByEmail(email) {
    return [...this.users.values()].find((u) => u.email.toLowerCase() === String(email).toLowerCase()) || null;
  }

  async findUserByUsername(username) {
    return [...this.users.values()].find((u) => u.username.toLowerCase() === String(username).toLowerCase()) || null;
  }

  async findUserById(id) {
    return this.users.get(id) || null;
  }

  async updateUser(id, patch) {
    const u = this.users.get(id);
    if (!u) return null;
    Object.assign(u, patch, { updatedAt: new Date() });
    return u;
  }

  async setResetToken(userId, tokenHash, expiry) {
    const u = this.users.get(userId);
    if (u) { u.resetTokenHash = tokenHash; u.resetTokenExp = expiry; }
    return u;
  }

  async findByResetToken(tokenHash) {
    return [...this.users.values()].find((u) => u.resetTokenHash === tokenHash && u.resetTokenExp > new Date()) || null;
  }

  async updatePassword(userId, passwordHash) {
    const u = this.users.get(userId);
    if (!u) return null;
    u.passwordHash = passwordHash;
    u.resetTokenHash = null;
    u.resetTokenExp = null;
    return u;
  }

  async listUsersByIds(ids) {
    return ids.map((id) => this.users.get(id)).filter(Boolean);
  }

  async searchUsers(q, limit = 10) {
    const ql = String(q).toLowerCase();
    return [...this.users.values()]
      .filter((u) => u.username.toLowerCase().includes(ql) || u.email.toLowerCase().includes(ql))
      .slice(0, limit);
  }

  async getProfile(userId) {
    return this.profiles.get(userId) || null;
  }

  async updateProfile(userId, patch) {
    const p = this.profiles.get(userId);
    if (!p) return null;
    Object.assign(p, patch);
    if (p.rating > p.peakRating) p.peakRating = p.rating;
    return p;
  }

  async addRatingHistory(userId, { rating, change, matchId }) {
    const list = this.ratingHistory.get(userId) || [];
    list.push({ id: uid(), userId, rating, change, matchId: matchId ?? null, createdAt: new Date() });
    this.ratingHistory.set(userId, list);
  }

  async getRatingHistory(userId, limit = 50) {
    return (this.ratingHistory.get(userId) || []).slice(-limit);
  }

  async addAchievement(userId, { code, label }) {
    const list = this.achievements.get(userId) || [];
    if (list.some((a) => a.code === code)) return null;
    const ach = { id: uid(), userId, code, label, earnedAt: new Date() };
    list.push(ach);
    this.achievements.set(userId, list);
    return ach;
  }

  async getAchievements(userId) {
    return this.achievements.get(userId) || [];
  }

  // ── Leagues ───────────────────────────────────────────────────────
  async createLeague(data) {
    const now = new Date();
    const league = {
      id: uid(), name: data.name, description: data.description ?? null,
      logoUrl: data.logoUrl ?? null, joinCode: data.joinCode, maxPlayers: data.maxPlayers ?? 8,
      createdBy: data.createdBy, timezone: data.timezone ?? 'UTC',
      matchDays: data.matchDays ?? ['SATURDAY'], matchHour: data.matchHour ?? 18,
      matchMinute: data.matchMinute ?? 0, timeControl: data.timeControl ?? '600+0',
      format: data.format ?? 'SINGLE', isPrivate: true, createdAt: now, updatedAt: now,
    };
    this.leagues.set(league.id, league);
    return league;
  }

  async findLeague(id) { return this.leagues.get(id) || null; }

  async findLeagueByCode(code) {
    return [...this.leagues.values()].find((l) => l.joinCode === String(code).toUpperCase()) || null;
  }

  async updateLeague(id, patch) {
    const l = this.leagues.get(id);
    if (!l) return null;
    Object.assign(l, patch, { updatedAt: new Date() });
    return l;
  }

  async listLeaguesForUser(userId) {
    const ids = new Set();
    for (const m of this.members.values()) {
      if (m.userId === userId && (m.status === 'ACTIVE' || m.status === 'PENDING')) ids.add(m.leagueId);
    }
    return [...this.leagues.values()].filter((l) => ids.has(l.id));
  }

  async addMember({ leagueId, userId, role = 'MEMBER', status = 'ACTIVE' }) {
    for (const m of this.members.values()) {
      if (m.leagueId === leagueId && m.userId === userId) {
        m.status = status;
        m.role = role;
        return m;
      }
    }
    const member = {
      id: uid(), leagueId, userId, role, status, joinedAt: new Date(),
    };
    this.members.set(member.id, member);
    return member;
  }

  async getMember(leagueId, userId) {
    return [...this.members.values()].find((m) => m.leagueId === leagueId && m.userId === userId) || null;
  }

  async listMembers(leagueId) {
    return [...this.members.values()].filter((m) => m.leagueId === leagueId && m.status !== 'REMOVED' && m.status !== 'LEFT');
  }

  async listMembersByStatus(leagueId, status) {
    return [...this.members.values()].filter((m) => m.leagueId === leagueId && m.status === status);
  }

  async updateMember(leagueId, userId, patch) {
    const m = await this.getMember(leagueId, userId);
    if (!m) return null;
    Object.assign(m, patch);
    return m;
  }

  async removeMember(leagueId, userId) {
    const m = await this.getMember(leagueId, userId);
    if (!m) return null;
    m.status = 'REMOVED';
    return m;
  }

  async memberCount(leagueId) {
    return (await this.listMembers(leagueId)).filter((m) => m.status === 'ACTIVE').length;
  }

  // ── Invitations ───────────────────────────────────────────────────
  async createInvitation({ leagueId, email, code, invitedBy }) {
    const inv = {
      id: uid(), leagueId, email: email.toLowerCase(), code, invitedBy,
      acceptedAt: null, expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000), createdAt: new Date(),
    };
    this.invitations.set(inv.id, inv);
    return inv;
  }

  async findInvitationByCode(code) {
    const inv = [...this.invitations.values()].find((i) => i.code === String(code).toUpperCase());
    if (!inv || inv.expiresAt < new Date()) return null;
    return inv;
  }

  async acceptInvitation(id) {
    const inv = this.invitations.get(id);
    if (inv) inv.acceptedAt = new Date();
    return inv;
  }

  async listInvitations(leagueId) {
    return [...this.invitations.values()].filter((i) => i.leagueId === leagueId);
  }

  // ── Seasons & schedule ────────────────────────────────────────────
  async createSeason({ leagueId, number, startDate, status = 'DRAFT' }) {
    const season = { id: uid(), leagueId, number, status, startDate, endDate: null };
    this.seasons.set(season.id, season);
    return season;
  }

  async findSeason(id) { return this.seasons.get(id) || null; }

  async listSeasons(leagueId) {
    return [...this.seasons.values()].filter((s) => s.leagueId === leagueId).sort((a, b) => a.number - b.number);
  }

  async getCurrentSeason(leagueId) {
    const all = await this.listSeasons(leagueId);
    return all.find((s) => s.status === 'ACTIVE') || null;
  }

  async getLatestSeason(leagueId) {
    const all = await this.listSeasons(leagueId);
    return all[all.length - 1] || null;
  }

  async updateSeason(id, patch) {
    const s = this.seasons.get(id);
    if (!s) return null;
    Object.assign(s, patch);
    return s;
  }

  async createRound({ seasonId, number, matchDate }) {
    const round = { id: uid(), seasonId, number, matchDate };
    this.rounds.set(round.id, round);
    return round;
  }

  async listRounds(seasonId) {
    return [...this.rounds.values()].filter((r) => r.seasonId === seasonId).sort((a, b) => a.number - b.number);
  }

  async createMatch(data) {
    const match = {
      id: uid(), seasonId: data.seasonId, leagueId: data.leagueId, roundId: data.roundId,
      roundNumber: data.roundNumber, whiteId: data.whiteId, blackId: data.blackId,
      status: 'SCHEDULED', result: null, endReason: null, winnerId: null,
      scheduledAt: data.scheduledAt, startedAt: null, endedAt: null,
      timeControl: data.timeControl, finalFen: null, pgn: null, moveCount: 0,
    };
    this.matches.set(match.id, match);
    return match;
  }

  async findMatch(id) { return this.matches.get(id) || null; }

  async updateMatch(id, patch) {
    const m = this.matches.get(id);
    if (!m) return null;
    Object.assign(m, patch);
    return m;
  }

  async listMatchesByLeague(leagueId) {
    return [...this.matches.values()].filter((m) => m.leagueId === leagueId)
      .sort((a, b) => a.scheduledAt - b.scheduledAt || a.roundNumber - b.roundNumber);
  }

  async listMatchesBySeason(seasonId) {
    return [...this.matches.values()].filter((m) => m.seasonId === seasonId)
      .sort((a, b) => a.roundNumber - b.roundNumber || a.scheduledAt - b.scheduledAt);
  }

  async listMatchesForUser(userId, { status, limit = 50 } = {}) {
    return [...this.matches.values()]
      .filter((m) => (m.whiteId === userId || m.blackId === userId) && (!status || m.status === status))
      .sort((a, b) => b.scheduledAt - a.scheduledAt)
      .slice(0, limit);
  }

  async upcomingMatchesForUser(userId, limit = 10) {
    const now = new Date();
    return [...this.matches.values()]
      .filter((m) => (m.whiteId === userId || m.blackId === userId)
        && (m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS')
        && (m.status === 'IN_PROGRESS' || m.scheduledAt >= now))
      .sort((a, b) => a.scheduledAt - b.scheduledAt)
      .slice(0, limit);
  }

  async recentCompletedForUser(userId, limit = 10) {
    return [...this.matches.values()]
      .filter((m) => (m.whiteId === userId || m.blackId === userId)
        && (m.status === 'COMPLETED' || m.status === 'FORFEITED'))
      .sort((a, b) => (b.endedAt || b.scheduledAt) - (a.endedAt || a.scheduledAt))
      .slice(0, limit);
  }

  async matchCountForSeason(seasonId) {
    return [...this.matches.values()].filter((m) => m.seasonId === seasonId).length;
  }

  // ── Moves ─────────────────────────────────────────────────────────
  async addMove(matchId, move) {
    const list = this.moves.get(matchId) || [];
    const row = { id: uid(), matchId, userId: move.userId ?? null, plyNumber: move.plyNumber,
      san: move.san, from: move.from, to: move.to, fen: move.fen,
      whiteClockMs: move.whiteClockMs, blackClockMs: move.blackClockMs,
      elapsedMs: move.elapsedMs, createdAt: new Date() };
    list.push(row);
    this.moves.set(matchId, list);
    return row;
  }

  async listMoves(matchId) {
    return (this.moves.get(matchId) || []).sort((a, b) => a.plyNumber - b.plyNumber);
  }

  // ── Reschedule requests ───────────────────────────────────────────
  async createRescheduleRequest({ matchId, requesterId, responderId, proposedAt, reason }) {
    const req = { id: uid(), matchId, requesterId, responderId, proposedAt,
      reason: reason ?? null, status: 'PENDING', createdAt: new Date() };
    this.reschedules.set(req.id, req);
    return req;
  }

  async findRescheduleRequest(id) { return this.reschedules.get(id) || null; }

  async listReschedules(matchId) {
    return [...this.reschedules.values()].filter((r) => r.matchId === matchId);
  }

  async pendingReschedulesForUser(userId) {
    return [...this.reschedules.values()].filter((r) => r.responderId === userId && r.status === 'PENDING');
  }

  async updateReschedule(id, patch) {
    const r = this.reschedules.get(id);
    if (!r) return null;
    Object.assign(r, patch);
    return r;
  }

  // ── Notifications ─────────────────────────────────────────────────
  async addNotification({ userId, type, title, body, link }) {
    const list = this.notifications.get(userId) || [];
    const note = { id: uid(), userId, type, title, body: body ?? '', link: link ?? null,
      read: false, createdAt: new Date() };
    list.unshift(note);
    this.notifications.set(userId, list.slice(0, 200));
    return note;
  }

  async listNotifications(userId, limit = 30) {
    return (this.notifications.get(userId) || []).slice(0, limit);
  }

  async unreadCount(userId) {
    return (this.notifications.get(userId) || []).filter((n) => !n.read).length;
  }

  async markNotificationsRead(userId, ids) {
    const list = this.notifications.get(userId) || [];
    for (const n of list) if (!ids || ids.includes(n.id)) n.read = true;
    return list;
  }

  // ── Chat messages ─────────────────────────────────────────────────
  async addMessage({ matchId, userId, text }) {
    const list = this.messages.get(matchId) || [];
    const msg = { id: uid(), matchId, userId, text, createdAt: new Date() };
    list.push(msg);
    this.messages.set(matchId, list.slice(-200));
    return msg;
  }

  async listMessages(matchId, limit = 100) {
    return (this.messages.get(matchId) || []).slice(-limit);
  }

  // ── Stats ─────────────────────────────────────────────────────────
  async topPlayers(limit = 20) {
    return [...this.profiles.values()]
      .sort((a, b) => b.rating - a.rating)
      .slice(0, limit);
  }

  // transaction helper — the memory store is synchronous so this is identity
  async runInTransaction(fn) {
    return fn(this);
  }
}
