# How Weekend Chess works

The same React client works with a Worker backed by D1 and a Node 24 server backed by SQLite. Both implement POST `/api/league` through `server/api.js`. Requests and responses use JSON over the same origin. Only the server can change stored state.

## Identity and storage

A random 16-character hex invite code opens a league until all seats fill. Each player generates a separate 32-byte random key in the browser. The server stores its SHA-256 digest and an unrelated player ID. Only the league state, player ID and revision go back to that player. The browser stores the original key on the device. A private sign-in URL carries the key in the fragment, which is cleared on load. Treat this URL as a password. Do not share it or log request bodies.

The visible tab checks for changes every 0.35–1.7 seconds and when it returns to the foreground. An unchanged revision yields a small response. An ordinary move updates only the matching board with a conditional SQLite JSON write. Different games can update concurrently. Recent clients receive changed boards until an event-wide change requires a fresh snapshot. Other writes use optimistic revision checks. The server checks membership, game, seat, turn and half-move number before applying a move. Spectators must belong to the same league.

## Tournament play

The format and clock are independent. See the [club guide](../README.md) for all settings. Existing leagues without new fields continue to use their original pairings, untimed controls and football scoring.

The server checks clock time on each authenticated request. A single player can check in for one live board at a time. Two check-ins start a four-second countdown. Once the game starts, elapsed time is deducted on the server and increment is credited only on legal moves. No background job is required. If a browser closes, the next request settles elapsed time before processing a move. A flag against insufficient mating material counts as a draw. The client estimates clock offset from round-trip timing. There is no lag compensation.

Swiss rounds use score-based pairings with no repeats and a rotating bye. The pairing limit ensures an available opponent even late in a tournament. Knockout winners advance automatically, with color-swapped replays after draws. Group winners and eligible runners-up play the knockout stage. Arena players join the queue again after each game, and uncompleted matches at the deadline are unscored. Hosts can record forfeits on unstarted scheduled boards.

The app is for casual games. There are no automated anti-cheat checks, identity verification or official ratings. Keep invitations and sign-in links private.
