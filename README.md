# Weekend Chess

[Play online](https://weekend-chess-club.silkymaple1024.chatgpt.site/) · [Local practice](https://the-dark-lord2002.github.io/weekend-chess/?practice)

Play a private chess season with friends. The public practice board works on a single device. Use **Create league** to switch to online play.

For a **1 vs 1** duel, choose your color or leave it random and share the invitation with one friend. The board opens when your friend joins. An accepted rematch swaps colors and keeps the match history. Duel results never affect league points.

1. Choose a league name and display name. The default four-player season has six games across three rounds. Home and away gives everyone both colors against each friend.
2. Share **Copy invite link** only with your group. It allows a visitor to claim an open seat. Each player should save **My seat → Copy private link** in a password manager. The private link signs you in on another device. Do not send it to the group.
3. When everyone has joined, the host selects **Start league**. Dates are suggestions. All fixtures can be played immediately. Select any game under **Schedule** to play or spectate.
4. A win is 3 points, a draw 1 and a loss 0. Ties are settled by total wins and then points among the still-tied players. If those are equal, the rank is shared. The champion appears after the last result.

Use the league name to switch between saved seasons and practice. Clearing browser data signs you out. Lost seats cannot be recovered without a saved link or a signed-in device. The host cannot play for other members.

## Development

Use Node 24 and run `npm ci`, `npm test` and `npm run dev`. For a single local server use `npm run build` followed by `npm start`. The app serves the web client and JSON endpoint on port 3000 by default. Keep the SQLite database on a persistent volume. Set DB_PATH to a new file when upgrading from the Socket.IO demo.

## Hosting

The website and API run on one origin. The browser checks for changes every 1.8 seconds while visible. A server validates each action with chess.js and conditionally updates the league revision to prevent concurrent overwrites. Only a hash of each personal sign-in key is persisted server-side. The league code grants lobby entry until the roster fills.

The hosted Worker build uses `npm run build:site` and the D1 binding DB. Apply schema migrations from drizzle in order. The Worker bundles the full client and serves the same league API as the local server. GitHub Pages by itself can only serve static files.

This is a casual league without clocks or stakes. No email, password, or GitHub account is required.
