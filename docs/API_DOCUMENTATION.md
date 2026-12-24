# API Documentation

Base URL: `/api` — all endpoints except auth require `Authorization: Bearer <JWT>`.

## Auth
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /auth/register | `{email, username, password}` | `{token, user}` 201 |
| POST | /auth/login | `{email, password}` | `{token, user, profile}` |
| POST | /auth/forgot-password | `{email}` | `{ok}` (always 200; link emailed or logged in dev) |
| POST | /auth/reset-password | `{token, password}` | `{ok}` |
| POST | /auth/logout | – | `{ok}` |
| GET | /me | – | `{user, profile, unreadNotifications}` |
| PATCH | /me/profile | `{bio?, country?, avatarUrl?}` | `{profile}` |

## Leagues
| Method | Path | Body / notes |
|---|---|---|
| POST | /leagues | `{name, maxPlayers(2-16), matchDays[FRIDAY\|SATURDAY\|SUNDAY], matchHour, matchMinute?, timezone, timeControl("600+0"), format(SINGLE\|DOUBLE), description?, startDate?}` |
| GET | /leagues | leagues of the caller, with role, memberCount, myRank |
| GET | /leagues/:leagueId | full detail: league, players, seasons, currentSeason, standings, upcoming, recent |
| GET | /leagues/code/:code | preview for join-by-code |
| POST | /leagues/join | `{code}` |
| PATCH | /leagues/:leagueId | admin — settings update |
| POST | /leagues/:leagueId/invite | admin — `{email}` → invitation code |
| DELETE | /leagues/:leagueId/members/:userId | admin — remove before season |
| POST | /leagues/:leagueId/season | admin — start season, auto-generates the round-robin schedule |
| POST | /leagues/:leagueId/season/complete | admin — end season, forfeit rest, save standings, crown champion |
| GET | /leagues/:leagueId/standings | `?seasonId=` optional |
| GET | /leagues/:leagueId/seasons/history | all seasons with matches |

## Matches
| Method | Path | Notes |
|---|---|---|
| GET | /matches | caller's upcoming + recent with opponent info |
| GET | /matches/:matchId | detail: players, moves, snapshot, messages, league |
| POST | /matches/:matchId/start | player/admin — starts a due match |
| POST | /matches/:matchId/reschedule | player — `{proposedAt, reason?}` (weekend only) |
| POST | /matches/:matchId/reschedule/respond | `{requestId, approve}` |
| GET | /reschedules/pending | requests awaiting the caller |
| POST | /matches/:matchId/admin-reschedule | admin — `{scheduledAt}` |
| POST | /matches/:matchId/admin-forfeit | admin — `{winnerId\|null}` |
| GET | /matches/:matchId/pgn | PGN text download |

## Users & notifications
| Method | Path | Notes |
|---|---|---|
| GET | /users/leaderboard | global top rated |
| GET | /users/search?q= | member search |
| GET | /users/:username | profile, rating history, achievements, matches |
| GET | /notifications | list + unread count |
| POST | /notifications/read | `{ids?}` (omitted = all) |

## Socket.IO events
Connect with `auth: {token}`. All game logic is server-authoritative — the client only sends intents.

**Client → server**
- `match:join {matchId}` / `match:leave {matchId}` — auto-starts a due match for players
- `match:move {matchId, from, to, promotion?}` — validated server-side (legality, turn, clock, identity)
- `match:resign {matchId}`
- `draw:offer / draw:accept / draw:decline {matchId}`
- `chat:send {matchId, text}` (1–300 chars)

**Server → client**
- `match:state` — full authoritative snapshot on every (re)join: fen, turn, clocks, moves, yourRole
- `move:made` — `{ply, san, from, to, fen, clocks}` broadcast to the room
- `move:rejected {matchId, message}`
- `clock {whiteMs, blackMs, running, turn}`
- `game:over {matchId, result, endReason, winnerId}` + `standings:dirty` to the league room
- `draw:offered / draw:resolved`, `chat:message`, `opponent:status {userId, online}`
- `notification:new` — pushed live

**Reconnection:** Socket.IO auto-reconnects; the client re-emits `match:join` and receives a fresh authoritative snapshot — moves and clocks survive refreshes and server restarts (games are reloaded from persisted moves).

**Errors:** 400 validation · 401 auth · 403 forbidden · 404 missing · 409 conflict · 429 rate-limited. Rate limits: 300 req/15 min general, 20/15 min on auth endpoints.
