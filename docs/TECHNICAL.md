# Architecture and operating notes

## Request flow

1. React renders the local demo without a network connection to the game server. Creating, joining or resuming a league opens Socket.IO to the configured backend.
2. Express serves the Vite build and exposes GET `/health`. Socket.IO accepts a `request` event with an acknowledgement callback. The client sends an action, never a trusted result or board.
3. The server associates a socket with one authenticated seat. For a move, it checks membership, game status, expected half-move count and turn, reconstructs the game from Standard Algebraic Notation (SAN), and validates the proposed move with chess.js.
4. The server writes the updated record to SQLite before broadcasting a `state` event to the league room. The public state includes the roster, schedule, moves, pending draw offers and results. Clients compute standings from these results.
5. After reconnection, the client uses its private seat token to request a fresh snapshot. A private token belongs to one league and never appears in an invite link.

## Project map

| File | Responsibility |
| --- | --- |
| src/main.jsx | Lobby, invites, saved seats, navigation, schedule, standings and socket lifecycle |
| src/play.jsx | Board input, promotion, move review and match controls |
| src/art.jsx, public/rook.svg | Original vector pieces, avatars and branding |
| src/league.js | Shared scheduling, standings, rules and demo data |
| server/app.js | Origin checks, socket actions, membership and SQLite writes |
| server/index.js | Host, port and environment configuration |
| tests/ | Node test runner for league logic and real Socket.IO connections |
| .github/workflows/pages.yml | Optional test, build and Pages upload |

## Socket messages

All requests carry a `type`. Acknowledgements contain the result or an `error` string. The public Snapshot omits the private token lookup table.

| Type | Additional fields | Access |
| --- | --- | --- |
| create | league, name | Creates a league and returns a seat token |
| join | code, name | Open league with a free seat |
| resume | code, token | Existing seat |
| start | code, start (YYYY-MM-DD) | Host before scheduling |
| move | code, game, ply, from, to, optional promotion | Assigned player on turn |
| offer, accept, decline, resign | code, game, ply | Assigned players, with opponent-only responses |

Example request for White's opening move in game 1, after the socket has joined the league.

```json
{"type":"move","code":"ABC123456789","game":1,"ply":0,"from":"e2","to":"e4"}
```

The client gets a new snapshot when a move succeeds. The expected ply prevents replaying a stale move. A draw offer remains open until answered, the opponent moves, or the game ends.

## Storage and scope

The SQLite table `leagues(code TEXT PRIMARY KEY, body TEXT NOT NULL)` holds one JSON record per league. It contains the public state and a private mapping from hashed seat tokens to player IDs. SQLite uses write-ahead logging. The default local file is `data/weekend.db`. Back up with SQLite's online backup facility or stop the service before copying the whole data directory. Keep backups private.

This is a small friends-only application. Use one server process and persistent disk. With up to 16 players and 120 matches, sending full league snapshots keeps reconnects simple. Large public tournaments would need stronger account management, resource limits and a shared database. The per-socket request limit is basic protection. Any visitor who can reach the server can create a league. Use host-level access restrictions if the whole service must be private.

The league code controls entry before the roster locks. Treat it as confidential. Seat tokens are stored in browser local storage. Anyone using that profile can act as the player. There is no account recovery, seat transfer, administrator adjudication, anti-cheat detection, rating system, countdown clock, or push notification. Use your group chat to agree on start times and playoff rules.

## Verification

Run `npm test` with Node.js 24. The suite checks all supported schedule sizes, special moves, rejection of unauthorized and stale actions, draw handling, result finality, and a two-client game followed by database reopening. Run `npm run build` separately to verify the React bundle. The [deployment checklist](DEPLOY.md#4-verify-before-the-first-weekend) covers the public network and storage.
