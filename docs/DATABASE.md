# Database Documentation

PostgreSQL via Prisma (schema: `server/prisma/schema.prisma`, migration: `server/prisma/migrations/`).

## Models (15)
- **User** — email/username unique, bcrypt passwordHash, role, online status, reset token (hashed, 1 h expiry)
- **Profile** — 1:1 with User: rating (Elo, start 1200), peak, W/D/L, streaks, championships
- **RatingHistory** — per-match rating deltas (feeds the profile chart)
- **Achievement** — unique per (user, code): FIRST_WIN, STREAK_5, per-league CHAMPION_*
- **League** — settings: matchDays[], matchHour, timezone, timeControl, format, unique joinCode
- **LeagueMember** — unique (league, user), role ADMIN|MEMBER, status ACTIVE|REMOVED|LEFT
- **Invitation** — email + code, 7-day expiry
- **Season** — unique (league, number), status DRAFT→ACTIVE→COMPLETED
- **Round** — unique (season, number), weekend matchDate
- **Match** — white/black FKs to User, status, result, endReason, scheduledAt, **unique (season, round, white, black)** prevents duplicate fixtures; finalFen + PGN stored; statsSettled flag guards one-time rating settlement
- **Move** — unique (match, plyNumber): san, from, to, fen, per-move remaining clocks (whiteClockMs/blackClockMs), elapsedMs, timestamp — complete game history enabling replay, PGN export and clock restoration after restart
- **RescheduleRequest** — requester/responder, proposedAt, PENDING→APPROVED/REJECTED
- **Notification** — typed, read flag, link; indexed for unread queries
- **Message** — match chat (300 chars), indexed by (match, createdAt)

## Integrity & consistency
- All foreign keys with explicit cascade/restrict behaviour (leagues cascade to seasons→matches→moves; player FKs RESTRICT so users with games can't be orphaned).
- **Transactions**: match finalization runs inside `repo.runInTransaction` — the result is written only if the row is still undecided, making duplicate results impossible under concurrent socket events. Statistics/ratings are settled exactly once per match (statsSettled flag inside the same guard).
- Clocks are computed server-side from persisted per-move remaining time; after a server restart `GameManager.restoreLiveMatches()` replays stored moves into chess.js and resumes clocks.
- **In-memory repository**: the same interface implemented without Postgres for local dev/tests.

## Useful queries
```sql
-- league table with tie-break inputs
SELECT m.white_id, m.black_id, m.result FROM "Match" m
WHERE m.season_id = :sid AND m.status IN ('COMPLETED','FORFEITED');

-- a player's rating curve
SELECT rating, change, "createdAt" FROM "RatingHistory"
WHERE user_id = :uid ORDER BY "createdAt";
```
