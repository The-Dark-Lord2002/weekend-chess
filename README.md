# Weekend Chess

[Play the demo](https://the-dark-lord2002.github.io/weekend-chess/) · Play both sides on one device. Your moves stay in this browser.

Run a private weekend chess league for 2–16 friends. Players join by link, play from their own browsers, and see the standings update after every result.

**[Build prompt](PROMPT.md)** · **[GitHub and deployment guide](docs/DEPLOY.md)** · **[How it works](docs/TECHNICAL.md)**

![Weekend Chess with the board, move history, and standings](docs/board.png)

## Try it locally

Install [Node.js 24 LTS](https://nodejs.org/) and open a terminal in the folder containing `package.json`.

```sh
npm ci
npm test
npm run build
npm start
```

Open **http://localhost:3000**. Keep the terminal running. The first screen is a sample league where you can play both sides. Use the circular arrow above move history to reset the demo game.

For development, use `npm run dev` after installing dependencies. Open the Vite address printed in the terminal, normally http://localhost:5173. Stop the production server first because both commands use port 3000.

## Play your first weekend

1. Choose **Create league**, enter a league name and your display name. You take the first seat and become the host.
2. Select **Invite**, copy the link, and send it privately. Use a public HTTPS deployment for remote friends. A localhost link works only on your own computer.
3. Each friend opens the link in their usual browser, chooses a unique name, and selects **Join league**. For a test on one computer, open the link in a second browser profile.
4. Check the lobby roster. Choose **Start league**, pick a Friday, Saturday, or Sunday, and confirm. This locks the seats and creates the full schedule.
5. Open **Schedule** and choose a pairing. White moves first. Select a piece and a highlighted square, or drag with a mouse. Use the arrows to review moves and return to the latest position to continue.
6. Open **Standings** to see scores. Use the league name dropdown to switch between leagues you've joined in this browser.

## League rules

- Every pair meets once. Six friends play five rounds of three matches each. Five friends play five rounds of two matches, with one bye each. A bye earns no points.
- Round dates are weekly reminders on the schedule. All rounds are available immediately. Games have no clock, so a missed weekend can be caught up later.
- A win earns 1 point, a draw ½, and a loss 0. Standings sort by points, wins, then display name. Alphabetical order is for display only. Agree on a playoff separately if needed.
- Checkmate and resignation award the opponent of the losing player a win. Stalemate, insufficient material, threefold repetition and the fifty-move rule produce automatic draws. Players can also agree to a draw.
- Members can watch other pairings. Only the assigned players can move, resign, or negotiate a draw. A completed game is final. Create a new league for a new season.

## Before you share

Use one public website address throughout the season. Seats are tied to the browser profile and website address. Keep site data, avoid private tabs, and use the same device to return. There is no password reset or seat transfer in this version. Invite links let anyone with the link join while the lobby is open.

The React interface can be published on GitHub Pages. **Live play also needs a running Node.js server with persistent storage.** The easiest setup serves the whole website from that server. Both options are in the [deployment guide](docs/DEPLOY.md).
