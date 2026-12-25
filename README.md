# Weekend Chess v1.0

[Play online](https://weekend-chess-club.silkymaple1024.chatgpt.site/) · [Local practice](https://weekend-chess-club.silkymaple1024.chatgpt.site/#practice)

The public home page lets you **Create game**, **Join game** with an invite link or code, or reopen a saved seat in **My games**. The home page never lists other players’ rooms. Choose **Practice** on the home page to play both sides on this device and explore the example season.

When creating or joining a room, tap **Avatar** beside your display name. Choose from six illustrated portraits and six animals. No photo upload is needed. The room stores the avatar with your seat, and this browser suggests your last choice for your next game.

**Home** returns you to the landing page without signing you out. Open **My games** to continue. Going home does not pause a running clock.

Use the globe on the home page, invitation form or game screen to switch between English, Spanish, French, Portuguese, Simplified Chinese, Hindi, Arabic, Persian and Japanese. The site uses your browser languages until you choose a language. Your choice is saved in this browser and does not affect the other players.

New duels and leagues expire one hour after creation if the host is still the only player. The server checks the deadline even if you close the page. A second player joining cancels the deadline. The rule does not retroactively close older rooms. Expiry blocks access and does not erase the database row.

For a duel, select **Create game** and **1 vs 1 duel**, choose your color or leave it random and share the invitation with one friend. The board opens when your friend joins. An accepted rematch swaps colors and keeps the match history. Duel results never affect league points.

## Customize your board

Open **Settings** using the gear beside the language selector. The preview updates as you try each combination. Your choices stay in this browser and other players can use their own settings.

- **Appearance** follows the device by default. Choose Light or Dark to override it.
- **Board color** offers Classic Green, Ocean Blue, Wooden Walnut, Midnight, Royal Purple and Minimal Gray.
- **Piece style** offers Classic, Modern, Minimalist and Traditional.
- **Game sounds** and **Animations** can be switched on or off separately. The app also respects the device’s reduced-motion preference.

Select **Full screen** beside the player above the board. Tap the same button again or press Escape to return. On devices that restrict native full screen, the board fills the browser window. The clock keeps running throughout.

## Learn and play

- [Learn chess](https://weekend-chess-club.silkymaple1024.chatgpt.site/#learn) by moving each piece, trying special moves and solving a checkmate puzzle.
- [Explore four openings](https://weekend-chess-club.silkymaple1024.chatgpt.site/#learn/openings) one move at a time. Try the Italian Game and Queen’s Gambit as White, or the Sicilian Defense and King’s Indian Defense as Black.
- [Compare tournament formats](https://weekend-chess-club.silkymaple1024.chatgpt.site/#learn/formats) for your group size and explore [scoring and clocks](https://weekend-chess-club.silkymaple1024.chatgpt.site/#learn/timing).
- [Use the site guide](https://weekend-chess-club.silkymaple1024.chatgpt.site/#guide) to create a room, invite friends, play, watch other boards and share results.

## Set up a club event

1. Select **Create game**, then **Tournament** and choose the format and capacity, up to 32 players including the organizer. Try **Swiss**, **30 players**, **6 rounds** and **Rapid 10+0** for a university event. This schedules 90 games across 15 boards. Budget at least two hours plus check-in and breaks.
2. Share **Copy invite link** only with your group. It allows a visitor to claim an open seat. Each player should save **My seat → Copy private link** in a password manager. The private link signs you in on another device. Do not send it to the group.
3. When everyone has joined, select **Start league**. You can also confirm a smaller roster before play. For a no-show after pairings, the host can open an unstarted board and record a forfeit.
4. Open **Match map** for the schedule, points and live boards. Use **My matches** to see your own pairings and byes. Filter by round, player or game status. Round-robin dates are suggestions. Select a completed game to review its moves. League members can watch each other, and only the paired players can move. For knockout events, the bracket in **Standings** determines who advances. For timed matches, both players select **Ready to play**. The first check-in lasts two minutes, or seven days for daily games. Once both are ready, a four-second countdown precedes White’s clock. In an arena, entering the queue is your check-in.
5. The clock runs on the server even when you close the page. A flag is recorded on the next server request. A move must reach the server before time runs out. Short controls are sensitive to lag and best for casual play.

### Formats

- Round-robin and home and away schedule every opponent once or twice. Weekly dates are suggestions.
- Swiss pairs similar scores after each round, avoiding repeat opponents. The unpaired player receives a win’s points, without a second bye. A minimum of four players is required. Choose up to ten rounds or half the field, whichever is smaller.
- Knockout advances winners and replays draws with colors reversed. The first stage uses byes for uneven brackets.
- Groups + knockout splits at least eight players into pools and then runs playoffs. At 30 players there are six groups of five. Six winners and the two strongest runners-up by points per game, then win rate, reach the quarterfinals. Random seeds break unresolved qualification ties.
- Arena lasts 15–180 minutes. Select **Find opponent** to queue for up to 90 seconds. Rejoin after each game. Only games completed by the deadline count.

### Scoring and time controls

Select football (3/1/0) or chess (1/½/0) scoring. Swiss uses opponents’ combined scores (Buchholz) as the first tiebreak. Ties then use total wins and points among still-tied players. Equal ranks share the title except in elimination events.

UltraBullet, Bullet, Blitz, Rapid, Classical, Daily, Custom and Untimed are available. For example, 3+2 means three minutes per side plus two seconds after each move. Daily resets each turn. The arena requires a live clock. Duel rematches keep the chosen control.

Select **Home** to return to the landing page. **My games** lists saved seats in this browser. Refreshing a room in the same tab reopens it. To invite a friend, use **Copy invite link** in the waiting room. Copying the board address does not give access to a seat. Clearing browser data signs you out. Lost seats cannot be recovered without a saved link or a signed-in device. The host cannot play for other members.

## Share final results

Once the tournament finishes, open **Standings → Results PDF**. Choose one of the nine languages, optionally include each scored game's result and timestamps, then select **Create PDF**. The language choice applies to the document only. Download the file or use **Share PDF** on devices that support file sharing.

The **Weekly Chess** scorecard lists every player's display name, place, wins, draws, losses and points. It uses the official standings, including ties and knockout progression. Places 1–3 receive gold, silver and bronze. Places 4–8 receive copper, and the remaining places receive iron.

The file is created in your browser and links to the public homepage. It includes no seat keys or room codes. Share the file with people you trust to see the players' names. Times use the exporting device's time zone. Older games may show a scheduled date or a dash where a timestamp was never recorded.

## Development

Use Node 24 and run `npm ci`, `npm test` and `npm run dev`. For a single local server use `npm run build` followed by `npm start`. The app serves the web client and JSON endpoint on port 3000 by default. Keep the SQLite database on a persistent volume. Set DB_PATH to a new file when upgrading from the Socket.IO demo.

## Hosting

The website and API run on one origin. Active players see a local move preview while the server validates it. The client discards rejected moves and checks for the opponent's response every 200 ms while waiting on the board. It slows down on other screens and pauses in hidden tabs. A server validates each action with chess.js and conditionally updates the league revision to prevent concurrent overwrites. Only a hash of each personal sign-in key is persisted server-side. The league code grants lobby entry until the roster fills.

The hosted Worker build uses `npm run build:site` and the D1 binding DB. Apply schema migrations from drizzle in order. The Worker bundles the full client and serves the same league API as the local server. GitHub Pages by itself can only serve static files.

This is a casual club app. It has no ratings, cash stakes or anti-cheat system. No email, password, or GitHub account is required.
