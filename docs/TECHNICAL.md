# How Weekend Chess works

The same React client works with a Worker backed by D1 and a Node 24 server backed by SQLite. Both implement POST `/api/league` through `server/api.js`. Requests and responses use JSON over the same origin. Only the server can change stored state.

## Identity and storage

A random 16-character hex invite code opens a league until all seats fill. Each player generates a separate 32-byte random key in the browser. The server stores its SHA-256 digest and an unrelated player ID. Only the league state, player ID and revision go back to that player. The browser stores the original key on the device. A private sign-in URL carries the key in the fragment, which is cleared on load. Treat this URL as a password. Do not share it or log request bodies.

The visible tab checks for changes every 1.8 seconds and when it returns to the foreground. An unchanged revision yields a small response. Each write checks the last database revision and retries if another fixture changed concurrently. The server checks membership, game, seat, turn and half-move number before applying a move. Spectators must belong to the same league.

## Competition

The circle method pairs everyone once, with byes for odd numbers. A return leg reverses colors. The host chooses a suggested start date and any game can be played from the schedule. The server replays the saved moves using chess.js. Results include checkmate, resignation, agreed draws, stalemate, threefold repetition, the fifty-move rule and insufficient material.

The table awards 3 points for a win and 1 for a draw. Ties use wins and then a mini-table between the remaining tied players. Equal ranks share first place when the season ends. Practice stays entirely local.

This is a casual app. It has no clocks, automated anti-cheat checks or identity verification. Invitations and sign-in links are bearer credentials. Keep them private.
