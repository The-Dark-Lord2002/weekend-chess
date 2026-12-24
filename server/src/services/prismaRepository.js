// Prisma (PostgreSQL / Supabase) repository — production storage path.
// Implements the same interface as memoryRepository. Uses Prisma Client
// directly; multi-row operations run inside prisma.$transaction where
// consistency matters (results, standings).

import { PrismaClient } from '@prisma/client';

export class PrismaRepository {
  constructor() {
    this.prisma = new PrismaClient();
  }

  async connect() {
    await this.prisma.$queryRaw`SELECT 1`;
    console.log('[db] PostgreSQL connected');
  }

  runInTransaction(fn) {
    return this.prisma.$transaction(async (tx) => fn(this._withClient(tx)));
  }

  _withClient(client) {
    // Returns a repository-like view over a transaction client so that
    // runInTransaction(fn) sees a consistent snapshot.
    const self = this;
    return {
      findMatch: (id) => client.match.findUnique({ where: { id } }),
      updateMatch: (id, data) => client.match.update({ where: { id }, data }),
      findUserById: (id) => client.user.findUnique({ where: { id } }),
      getProfile: (userId) => client.profile.findUnique({ where: { userId } }),
      updateProfile: (userId, data) => client.profile.update({ where: { userId }, data }),
      addRatingHistory: (data) => client.ratingHistory.create({ data }),
      addAchievement: (data) => client.achievement.upsert({ where: { userId_code: { userId: data.userId, code: data.code } }, create: data, update: {} }),
      addNotification: (data) => client.notification.create({ data }),
      addMove: async (matchId, move) => {
        return client.move.create({ data: {
          matchId, userId: move.userId ?? null, plyNumber: move.plyNumber,
          san: move.san, from: move.from, to: move.to, fen: move.fen,
          whiteClockMs: move.whiteClockMs, blackClockMs: move.blackClockMs, elapsedMs: move.elapsedMs,
        } });
      },
      listMoves: (matchId) => client.move.findMany({ where: { matchId }, orderBy: { plyNumber: 'asc' } }),
      updateSeason: (id, data) => client.season.update({ where: { id }, data }),
      updateLeague: (id, data) => client.league.update({ where: { id }, data }),
      createMatch: (data) => client.match.create({ data }),
      createRound: (data) => client.round.create({ data }),
      createSeason: (data) => client.season.create({ data }),
      ...self._proxied(client),
    };
  }

  _proxied(client) {
    const self = this;
    const methods = Object.getOwnPropertyNames(PrismaRepository.prototype)
      .filter((n) => n !== 'constructor' && n !== 'connect' && !n.startsWith('_') && n !== 'runInTransaction');
    const out = {};
    for (const name of methods) {
      out[name] = (...args) => self[name].call({ ...self, prisma: client, _txClient: client }, ...args);
    }
    return out;
  }

  // ── Users ─────────────────────────────────────────────────────────
  async createUser({ email, username, passwordHash, avatarUrl }) {
    try {
      const user = await this.prisma.user.create({
        data: { email: email.toLowerCase(), username, passwordHash, avatarUrl: avatarUrl ?? null },
      });
      await this.prisma.profile.create({ data: { userId: user.id } });
      return user;
    } catch (err) {
      if (err.code === 'P2002') {
        const target = err.meta?.target?.join(',') || '';
        throw Object.assign(new Error('duplicate'), {
          code: target.includes('email') ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN',
        });
      }
      throw err;
    }
  }

  findUserByEmail(email) {
    return this.prisma.user.findUnique({ where: { email: String(email).toLowerCase() } });
  }

  findUserByUsername(username) {
    return this.prisma.user.findUnique({ where: { username } });
  }

  findUserById(id) { return this.prisma.user.findUnique({ where: { id } }); }

  updateUser(id, patch) { return this.prisma.user.update({ where: { id }, data: patch }); }

  setResetToken(userId, tokenHash, resetTokenExp) {
    return this.prisma.user.update({ where: { id: userId }, data: { resetTokenHash: tokenHash, resetTokenExp } });
  }

  findByResetToken(tokenHash) {
    return this.prisma.user.findFirst({
      where: { resetTokenHash: tokenHash, resetTokenExp: { gt: new Date() } },
    });
  }

  updatePassword(userId, passwordHash) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, resetTokenHash: null, resetTokenExp: null },
    });
  }

  listUsersByIds(ids) { return this.prisma.user.findMany({ where: { id: { in: ids } } }); }

  searchUsers(q, limit = 10) {
    return this.prisma.user.findMany({
      where: { OR: [{ username: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] },
      take: limit,
    });
  }

  getProfile(userId) { return this.prisma.profile.findUnique({ where: { userId } }); }

  async updateProfile(userId, patch) {
    const profile = await this.prisma.profile.update({ where: { userId }, data: patch });
    if (profile.rating > profile.peakRating) {
      return this.prisma.profile.update({ where: { userId }, data: { peakRating: profile.rating } });
    }
    return profile;
  }

  addRatingHistory(userId, data) {
    return this.prisma.ratingHistory.create({ data: { userId, rating: data.rating, change: data.change, matchId: data.matchId ?? null } });
  }

  getRatingHistory(userId, limit = 50) {
    return this.prisma.ratingHistory.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, take: limit });
  }

  async addAchievement(userId, { code, label }) {
    try {
      return await this.prisma.achievement.create({ data: { userId, code, label } });
    } catch (err) {
      if (err.code === 'P2002') return null; // already earned
      throw err;
    }
  }

  getAchievements(userId) {
    return this.prisma.achievement.findMany({ where: { userId }, orderBy: { earnedAt: 'desc' } });
  }

  // ── Leagues ───────────────────────────────────────────────────────
  createLeague(data) { return this.prisma.league.create({ data }); }

  findLeague(id) { return this.prisma.league.findUnique({ where: { id } }); }

  findLeagueByCode(code) { return this.prisma.league.findUnique({ where: { joinCode: String(code).toUpperCase() } }); }

  updateLeague(id, patch) { return this.prisma.league.update({ where: { id }, data: patch }); }

  async listLeaguesForUser(userId) {
    const memberships = await this.prisma.leagueMember.findMany({
      where: { userId, status: { in: ['ACTIVE', 'PENDING'] } },
      include: { league: true },
    });
    return memberships.map((m) => m.league);
  }

  addMember({ leagueId, userId, role = 'MEMBER', status = 'ACTIVE' }) {
    return this.prisma.leagueMember.upsert({
      where: { leagueId_userId: { leagueId, userId } },
      create: { leagueId, userId, role, status },
      update: { role, status },
    });
  }

  getMember(leagueId, userId) {
    return this.prisma.leagueMember.findUnique({ where: { leagueId_userId: { leagueId, userId } } });
  }

  listMembers(leagueId) {
    return this.prisma.leagueMember.findMany({
      where: { leagueId, status: { in: ['ACTIVE', 'PENDING'] } },
      orderBy: { joinedAt: 'asc' },
    });
  }

  listMembersByStatus(leagueId, status) {
    return this.prisma.leagueMember.findMany({ where: { leagueId, status } });
  }

  updateMember(leagueId, userId, patch) {
    return this.prisma.leagueMember.update({ where: { leagueId_userId: { leagueId, userId } }, data: patch });
  }

  removeMember(leagueId, userId) {
    return this.prisma.leagueMember.update({ where: { leagueId_userId: { leagueId, userId } }, data: { status: 'REMOVED' } });
  }

  // ── Invitations ───────────────────────────────────────────────────
  createInvitation({ leagueId, email, code, invitedBy }) {
    return this.prisma.invitation.create({ data: { leagueId, email: email.toLowerCase(), code, invitedBy } });
  }

  findInvitationByCode(code) {
    return this.prisma.invitation.findFirst({ where: { code: String(code).toUpperCase(), acceptedAt: null, expiresAt: { gt: new Date() } } });
  }

  acceptInvitation(id) { return this.prisma.invitation.update({ where: { id }, data: { acceptedAt: new Date() } }); }

  listInvitations(leagueId) {
    return this.prisma.invitation.findMany({ where: { leagueId }, orderBy: { createdAt: 'desc' } });
  }

  // ── Seasons ───────────────────────────────────────────────────────
  createSeason(data) { return this.prisma.season.create({ data }); }

  findSeason(id) { return this.prisma.season.findUnique({ where: { id } }); }

  listSeasons(leagueId) {
    return this.prisma.season.findMany({ where: { leagueId }, orderBy: { number: 'asc' } });
  }

  async getCurrentSeason(leagueId) {
    const [s] = await this.prisma.season.findMany({ where: { leagueId, status: 'ACTIVE' }, orderBy: { number: 'desc' }, take: 1 });
    return s || null;
  }

  async getLatestSeason(leagueId) {
    const [s] = await this.prisma.season.findMany({ where: { leagueId }, orderBy: { number: 'desc' }, take: 1 });
    return s || null;
  }

  updateSeason(id, patch) { return this.prisma.season.update({ where: { id }, data: patch }); }

  createRound(data) { return this.prisma.round.create({ data }); }

  listRounds(seasonId) {
    return this.prisma.round.findMany({ where: { seasonId }, orderBy: { number: 'asc' } });
  }

  createMatch(data) { return this.prisma.match.create({ data }); }

  findMatch(id) { return this.prisma.match.findUnique({ where: { id } }); }

  updateMatch(id, patch) { return this.prisma.match.update({ where: { id }, data: patch }); }

  listMatchesByLeague(leagueId) {
    return this.prisma.match.findMany({ where: { leagueId }, orderBy: [{ scheduledAt: 'asc' }, { roundNumber: 'asc' }] });
  }

  listMatchesBySeason(seasonId) {
    return this.prisma.match.findMany({ where: { seasonId }, orderBy: [{ roundNumber: 'asc' }, { scheduledAt: 'asc' }] });
  }

  listMatchesForUser(userId, { status, limit = 50 } = {}) {
    return this.prisma.match.findMany({
      where: { OR: [{ whiteId: userId }, { blackId: userId }], ...(status ? { status } : {}) },
      orderBy: { scheduledAt: 'desc' },
      take: limit,
    });
  }

  upcomingMatchesForUser(userId, limit = 10) {
    return this.prisma.match.findMany({
      where: {
        OR: [{ whiteId: userId }, { blackId: userId }],
        AND: [{ OR: [{ status: 'IN_PROGRESS' }, { status: 'SCHEDULED', scheduledAt: { gte: new Date() } }] }],
      },
      orderBy: { scheduledAt: 'asc' },
      take: limit,
    });
  }

  recentCompletedForUser(userId, limit = 10) {
    return this.prisma.match.findMany({
      where: { OR: [{ whiteId: userId }, { blackId: userId }], status: { in: ['COMPLETED', 'FORFEITED'] } },
      orderBy: { endedAt: 'desc' },
      take: limit,
    });
  }

  matchCountForSeason(seasonId) {
    return this.prisma.match.count({ where: { seasonId } });
  }

  // ── Moves ─────────────────────────────────────────────────────────
  addMove(matchId, move) {
    return this.prisma.move.create({ data: {
      matchId, userId: move.userId ?? null, plyNumber: move.plyNumber,
      san: move.san, from: move.from, to: move.to, fen: move.fen,
      whiteClockMs: move.whiteClockMs, blackClockMs: move.blackClockMs, elapsedMs: move.elapsedMs,
    } });
  }

  listMoves(matchId) {
    return this.prisma.move.findMany({ where: { matchId }, orderBy: { plyNumber: 'asc' } });
  }

  // ── Reschedules ───────────────────────────────────────────────────
  createRescheduleRequest(data) { return this.prisma.rescheduleRequest.create({ data }); }

  findRescheduleRequest(id) { return this.prisma.rescheduleRequest.findUnique({ where: { id } }); }

  listReschedules(matchId) {
    return this.prisma.rescheduleRequest.findMany({ where: { matchId }, orderBy: { createdAt: 'desc' } });
  }

  pendingReschedulesForUser(userId) {
    return this.prisma.rescheduleRequest.findMany({ where: { responderId: userId, status: 'PENDING' } });
  }

  updateReschedule(id, patch) {
    return this.prisma.rescheduleRequest.update({ where: { id }, data: patch });
  }

  // ── Notifications ─────────────────────────────────────────────────
  async addNotification(data) {
    const note = await this.prisma.notification.create({ data });
    return note;
  }

  listNotifications(userId, limit = 30) {
    return this.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: limit });
  }

  async unreadCount(userId) {
    return this.prisma.notification.count({ where: { userId, read: false } });
  }

  async markNotificationsRead(userId, ids) {
    await this.prisma.notification.updateMany({
      where: { userId, ...(ids ? { id: { in: ids } } : {}) },
      data: { read: true },
    });
  }

  // ── Chat ──────────────────────────────────────────────────────────
  addMessage(data) { return this.prisma.message.create({ data }); }

  listMessages(matchId, limit = 100) {
    return this.prisma.message.findMany({ where: { matchId }, orderBy: { createdAt: 'asc' }, take: limit });
  }

  // ── Stats ─────────────────────────────────────────────────────────
  topPlayers(limit = 20) {
    return this.prisma.profile.findMany({
      where: { totalGames: { gt: 0 } },
      orderBy: { rating: 'desc' },
      take: limit,
    });
  }
}
