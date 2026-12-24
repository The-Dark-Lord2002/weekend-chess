// Express middleware: JWT auth, league-membership and league-admin guards,
// validation helper, and centralized async error handling.

import { verifyToken } from '../services/authService.js';

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Wrap async route handlers so rejections reach the error middleware. */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/** Require a valid Bearer token; attaches req.user. */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const payload = token && verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.auth = payload;
  next();
}

/** Factory: middleware that injects req.user (fresh from the store). */
export function loadUser(repo) {
  return asyncHandler(async (req, res, next) => {
    const user = await repo.findUserById(req.auth.sub);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    req.user = user;
    next();
  });
}

/** Validate req.body against a zod schema; throws 400 on failure. */
export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issue = result.error.issues[0];
      return next(new HttpError(400, `${issue.path.join('.') || 'body'}: ${issue.message}`));
    }
    req.body = result.data;
    next();
  };
}

/** Factory: require the requester to be an ACTIVE member of :leagueId. */
export function requireLeagueMember(repo) {
  return asyncHandler(async (req, res, next) => {
    const member = await repo.getMember(req.params.leagueId, req.user.id);
    if (!member || member.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'You are not a member of this league' });
    }
    req.member = member;
    next();
  });
}

/** Factory: require the requester to be a league ADMIN; injects req.league. */
export function requireLeagueAdmin(repo) {
  return asyncHandler(async (req, res, next) => {
    const league = await repo.findLeague(req.params.leagueId);
    if (!league) return res.status(404).json({ error: 'League not found' });
    const member = await repo.getMember(league.id, req.user.id);
    if (!member || member.status !== 'ACTIVE' || member.role !== 'ADMIN') {
      return res.status(403).json({ error: 'League admin privileges required' });
    }
    req.member = member;
    req.league = league;
    next();
  });
}
