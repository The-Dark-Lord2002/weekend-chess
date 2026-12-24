// League controller: creation, invitations, joining, membership management,
// season lifecycle (start → generate schedule → complete), standings.

import { asyncHandler, HttpError } from '../middleware/auth.js';
import { randomCode, toPublicUser, asDate } from '../utilities/helpers.js';
import { generateSchedule, roundCount, totalMatches } from '../utilities/scheduler.js';
import { computeStandings } from '../utilities/standings.js';
import { LEAGUE_MIN_PLAYERS, LEAGUE_MAX_PLAYERS } from '../../../shared/constants.js';

export function createLeagueController(repo, notifier, gameManager) {
  async function leagueDetail(league, viewer) {
    const members = await repo.listMembers(league.id);
    const memberUsers = await repo.listUsersByIds(members.map((m) => m.userId));
    const profiles = await Promise.all(memberUsers.map((u) => repo.getProfile(u.id)));
    const seasons = await repo.listSeasons(league.id);
    const current = seasons.find((s) => s.status === 'ACTIVE') || null;
    const matches = current ? await repo.listMatchesBySeason(current.id) : [];

    const players = memberUsers.map((u, i) => ({
      id: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      isOnline: u.isOnline,
      role: members.find((m) => m.userId === u.id)?.role,
      joinedAt: members.find((m) => m.userId === u.id)?.joinedAt,
      rating: profiles[i]?.rating ?? 1200,
    }));

    const standings = computeStandings(players, matches);

    const me = viewer ? members.find((m) => m.userId === viewer.id) : null;
    return {
      league,
      isMember: Boolean(me && me.status === 'ACTIVE'),
      myRole: me?.role ?? null,
      players,
      seasons: seasons.map((s) => ({
        ...s,
        matchCount: matches.length && s.id === current?.id ? matches.length : undefined,
      })),
      currentSeason: current,
      standings,
      upcoming: matches
        .filter((m) => m.status === 'SCHEDULED' && m.scheduledAt >= new Date())
        .slice(0, 8),
      recent: matches
        .filter((m) => m.status === 'COMPLETED' || m.status === 'FORFEITED')
        .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0))
        .slice(0, 8),
    };
  }

  return {
    create: asyncHandler(async (req, res) => {
      const { name, description, maxPlayers, timezone, matchDays, matchHour,
              matchMinute, timeControl, format, startDate, logoUrl } = req.body;
      if (!name || name.trim().length < 3) throw new HttpError(400, 'League name must be at least 3 characters');
      const max = Number(maxPlayers) || 8;
      if (max < LEAGUE_MIN_PLAYERS || max > LEAGUE_MAX_PLAYERS) {
        throw new HttpError(400, `League size must be between ${LEAGUE_MIN_PLAYERS} and ${LEAGUE_MAX_PLAYERS} players`);
      }
      const days = Array.isArray(matchDays) && matchDays.length
        ? matchDays.filter((d) => ['FRIDAY', 'SATURDAY', 'SUNDAY'].includes(d))
        : ['SATURDAY'];
      if (!days.length) throw new HttpError(400, 'Pick at least one weekend match day');

      const league = await repo.createLeague({
        name: name.trim().slice(0, 60),
        description: description?.slice(0, 500),
        logoUrl,
        joinCode: randomCode(8),
        maxPlayers: max,
        createdBy: req.user.id,
        timezone: timezone || 'UTC',
        matchDays: days,
        matchHour: Math.min(23, Math.max(0, Number(matchHour) || 18)),
        matchMinute: Number(matchMinute) === 30 ? 30 : 0,
        timeControl: /^\d+\+\d+$/.test(timeControl || '') ? timeControl : '600+0',
        format: format === 'DOUBLE' ? 'DOUBLE' : 'SINGLE',
      });
      await repo.addMember({ leagueId: league.id, userId: req.user.id, role: 'ADMIN' });
      res.status(201).json(await leagueDetail(league, req.user));
    }),

    listMine: asyncHandler(async (req, res) => {
      const leagues = await repo.listLeaguesForUser(req.user.id);
      const out = [];
      for (const league of leagues) {
        const member = await repo.getMember(league.id, req.user.id);
        const seasons = await repo.listSeasons(league.id);
        const current = seasons.find((s) => s.status === 'ACTIVE') || seasons[seasons.length - 1] || null;
        let standings = [];
        if (current) {
          const ms = await repo.listMembers(league.id);
          const us = await repo.listUsersByIds(ms.filter((m) => m.status === 'ACTIVE').map((m) => m.userId));
          const players = [];
          for (const u of us) {
            players.push({ id: u.id, username: u.username, avatarUrl: u.avatarUrl, rating: (await repo.getProfile(u.id))?.rating ?? 1200 });
          }
          standings = computeStandings(players, await repo.listMatchesBySeason(current.id));
        }
        out.push({
          league,
          role: member?.role,
          memberCount: (await repo.listMembers(league.id)).filter((m) => m.status === 'ACTIVE').length,
          currentSeason: current,
          myRank: standings.find((r) => r.userId === req.user.id)?.rank ?? null,
        });
      }
      res.json({ leagues: out });
    }),

    detail: asyncHandler(async (req, res) => {
      const league = await repo.findLeague(req.params.leagueId);
      if (!league) throw new HttpError(404, 'League not found');
      res.json(await leagueDetail(league, req.user));
    }),

    getByCode: asyncHandler(async (req, res) => {
      const league = await repo.findLeagueByCode(req.params.code);
      if (!league) throw new HttpError(404, 'No league found for this code');
      const members = await repo.listMembers(league.id);
      res.json({
        league,
        memberCount: members.filter((m) => m.status === 'ACTIVE').length,
        alreadyMember: Boolean(req.user && members.find((m) => m.userId === req.user.id && m.status === 'ACTIVE')),
      });
    }),

    join: asyncHandler(async (req, res) => {
      const { code } = req.body;
      const league = await repo.findLeagueByCode(code || req.params.code || '');
      if (!league) throw new HttpError(404, 'No league found for this code');
      const existing = await repo.getMember(league.id, req.user.id);
      if (existing && existing.status === 'REMOVED') {
        throw new HttpError(403, 'You were removed from this league');
      }
      if (existing && existing.status === 'ACTIVE') {
        throw new HttpError(409, 'You are already a member');
      }
      const active = (await repo.listMembers(league.id)).filter((m) => m.status === 'ACTIVE');
      const current = await repo.getCurrentSeason(league.id);
      if (current) throw new HttpError(409, 'Season already in progress — joining is closed until next season');
      if (!existing && active.length >= league.maxPlayers) {
        throw new HttpError(409, 'This league is full');
      }
      await repo.addMember({ leagueId: league.id, userId: req.user.id, status: 'ACTIVE' });
      res.json(await leagueDetail(league, req.user));
    }),

    update: asyncHandler(async (req, res) => {
      const league = await repo.findLeague(req.params.leagueId);
      if (!league) throw new HttpError(404, 'League not found');
      const patch = {};
      const allowed = ['name', 'description', 'logoUrl', 'timezone', 'timeControl', 'format'];
      for (const key of allowed) {
        if (req.body[key] !== undefined) patch[key] = req.body[key];
      }
      if (Array.isArray(req.body.matchDays)) {
        patch.matchDays = req.body.matchDays.filter((d) => ['FRIDAY', 'SATURDAY', 'SUNDAY'].includes(d));
      }
      if (req.body.matchHour !== undefined) patch.matchHour = Math.min(23, Math.max(0, Number(req.body.matchHour) || 0));
      if (req.body.maxPlayers !== undefined) {
        const max = Number(req.body.maxPlayers);
        if (max < 2 || max > 16) throw new HttpError(400, 'maxPlayers must be 2-16');
        patch.maxPlayers = max;
      }
      await repo.updateLeague(league.id, patch);
      res.json(await leagueDetail(await repo.findLeague(league.id), req.user));
    }),

    // ── Membership management (admin) ─────────────────────────────────
    invite: asyncHandler(async (req, res) => {
      const { email } = req.body;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw new HttpError(400, 'Invalid email');
      const inv = await repo.createInvitation({
        leagueId: req.params.leagueId,
        email,
        code: randomCode(8),
        invitedBy: req.user.id,
      });
      const existingUser = await repo.findUserByEmail(email);
      if (existingUser) {
        await notifier(existingUser.id, {
          type: 'LEAGUE_INVITE',
          title: `Invitation: ${req.league.name}`,
          body: `${req.user.username} invited you to join "${req.league.name}".`,
          link: `/join/${inv.code}`,
        });
      }
      res.status(201).json({
        invitation: inv,
        inviteLink: `/join/${inv.code}`,
        emailSentToNewUser: false,
      });
    }),

    listInvitations: asyncHandler(async (req, res) => {
      const invs = await repo.listInvitations(req.params.leagueId);
      res.json({ invitations: invs });
    }),

    removeMember: asyncHandler(async (req, res) => {
      const { userId } = req.params;
      if (userId === req.user.id) throw new HttpError(400, 'You cannot remove yourself');
      const current = await repo.getCurrentSeason(req.params.leagueId);
      if (current) throw new HttpError(409, 'Cannot remove players during an active season');
      const member = await repo.getMember(req.params.leagueId, userId);
      if (!member) throw new HttpError(404, 'Member not found');
      await repo.removeMember(req.params.leagueId, userId);
      res.json({ ok: true });
    }),

    leave: asyncHandler(async (req, res) => {
      const current = await repo.getCurrentSeason(req.params.leagueId);
      if (current) throw new HttpError(409, 'Cannot leave during an active season');
      const member = await repo.getMember(req.params.leagueId, req.user.id);
      if (!member) throw new HttpError(404, 'You are not a member');
      if (member.role === 'ADMIN') throw new HttpError(400, 'Admins cannot leave their own league');
      await repo.updateMember(req.params.leagueId, req.user.id, { status: 'LEFT' });
      res.json({ ok: true });
    }),

    // ── Seasons ───────────────────────────────────────────────────────
    startSeason: asyncHandler(async (req, res) => {
      const league = req.league;
      const members = (await repo.listMembers(league.id)).filter((m) => m.status === 'ACTIVE');
      if (members.length < 2) throw new HttpError(400, 'At least 2 active players are required to start a season');
      const active = await repo.getCurrentSeason(league.id);
      if (active) throw new HttpError(409, 'A season is already in progress');
      const latest = await repo.getLatestSeason(league.id);
      const number = (latest?.number || 0) + 1;
      const startDate = req.body?.startDate ? asDate(req.body.startDate) : new Date();

      const season = await repo.createSeason({ leagueId: league.id, number, startDate, status: 'ACTIVE' });

      const rounds = generateSchedule(
        members.map((m) => m.userId),
        {
          startDate,
          matchDays: league.matchDays,
          matchHour: league.matchHour,
          matchMinute: league.matchMinute,
          format: league.format,
        },
      );

      let total = 0;
      for (const r of rounds) {
        const round = await repo.createRound({ seasonId: season.id, number: r.number, matchDate: r.matchDate });
        for (const p of r.pairings) {
          if (p.bye) continue;
          await repo.createMatch({
            seasonId: season.id,
            leagueId: league.id,
            roundId: round.id,
            roundNumber: r.number,
            whiteId: p.white,
            blackId: p.black,
            scheduledAt: r.matchDate,
            timeControl: league.timeControl,
          });
          total++;
        }
      }

      for (const m of members) {
        await notifier(m.userId, {
          type: 'SEASON_STARTED',
          title: `Season ${number} started!`,
          body: `${league.name}: ${rounds.length} rounds, ${total} matches. First round ${rounds[0].matchDate.toDateString()}.`,
          link: `/league/${league.id}/schedule`,
        });
      }

      res.status(201).json({
        season,
        rounds: rounds.length,
        matches: total,
        expected: totalMatches(members.length, league.format),
      });
    }),

    completeSeason: asyncHandler(async (req, res) => {
      const league = req.league;
      const season = await repo.getCurrentSeason(league.id);
      if (!season) throw new HttpError(409, 'No active season');
      const matches = await repo.listMatchesBySeason(season.id);
      const members = (await repo.listMembers(league.id)).filter((m) => m.status === 'ACTIVE');
      const users = await repo.listUsersByIds(members.map((m) => m.userId));

      // Forfeit every unfinished match (counted as a loss for both sides
      // unless the admin set an explicit result — here we mark cancelled/forfeit).
      for (const m of matches) {
        if (m.status === 'SCHEDULED') {
          await repo.updateMatch(m.id, { status: 'FORFEITED', endReason: 'ADMIN_FORFEIT', endedAt: new Date() });
        }
        if (m.status === 'IN_PROGRESS') {
          await gameManager.finalize(m.id, { result: 'DRAW', endReason: 'ABANDONMENT' });
        }
      }

      const standingsPlayers = [];
      for (const u of users) {
        standingsPlayers.push({ id: u.id, username: u.username, avatarUrl: u.avatarUrl, rating: (await repo.getProfile(u.id))?.rating ?? 1200 });
      }
      const standings = computeStandings(standingsPlayers, await repo.listMatchesBySeason(season.id));

      await repo.updateSeason(season.id, { status: 'COMPLETED', endDate: new Date() });

      const champion = standings[0];
      if (champion && standings.length > 1 && champion.points > (standings[1]?.points ?? 0)) {
        await repo.updateProfile(champion.userId, { championships: ((await repo.getProfile(champion.userId))?.championships || 0) + 1 });
        await repo.addAchievement(champion.userId, { code: `CHAMPION_${league.id}_S${season.number}`, label: `Champion — ${league.name} S${season.number}` });
      }
      for (const s of standings) {
        await repo.addNotification({
          userId: s.userId,
          type: 'SEASON_COMPLETED',
          title: champion && s.rank === 1 ? '🏆 You are the champion!' : `Season ${season.number} finished`,
          body: champion ? `${champion.username} wins ${league.name} season ${season.number}. You placed #${s.rank}.` : 'Season completed.',
          link: `/league/${league.id}/leaderboard`,
        });
      }

      res.json({ season: { ...season, status: 'COMPLETED' }, standings });
    }),

    seasonStandings: asyncHandler(async (req, res) => {
      const { leagueId, seasonId } = req.params;
      const season = seasonId
        ? await repo.findSeason(seasonId)
        : (await repo.getCurrentSeason(leagueId)) || (await repo.getLatestSeason(leagueId));
      if (!season) return res.json({ season: null, standings: [], matches: [] });
      const matches = await repo.listMatchesBySeason(season.id);
      const members = await repo.listMembers(leagueId);
      const users = await repo.listUsersByIds(members.filter((m) => m.status === 'ACTIVE').map((m) => m.userId));
      const players = [];
      for (const u of users) {
        players.push({ id: u.id, username: u.username, avatarUrl: u.avatarUrl, rating: (await repo.getProfile(u.id))?.rating ?? 1200 });
      }
      res.json({ season, standings: computeStandings(players, matches), matches });
    }),

    history: asyncHandler(async (req, res) => {
      const seasons = await repo.listSeasons(req.params.leagueId);
      const out = [];
      for (const s of seasons) {
        const matches = await repo.listMatchesBySeason(s.id);
        out.push({ season: s, matches });
      }
      res.json({ seasons: out });
    }),
  };
}
