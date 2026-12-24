# Build prompt for Weekend Chess

Copy the text below into a coding assistant. It is self-contained and can also guide changes to the included project.

---

Build a working English-language website called **Weekend Chess** for a small group of friends. We want to organize a round-robin league on weekends, play online from phones and laptops, and keep our standings across weeks. Deliver the complete source code, tests, and beginner-friendly GitHub deployment instructions.

## Technical choices

Use React with Vite for the browser, Node.js 24 with Express and Socket.IO for the server, chess.js for move validation, and SQLite for persistent storage. Use npm with a committed lockfile. Support both a single Node.js service that serves the production React build and a GitHub Pages frontend connected to a separate HTTPS backend. Keep the MVP usable without paid APIs, email, or third-party login.

## User experience

- Show a playable local sample league on first visit. Label it Demo, save demo changes locally, and let visitors control both colors or reset the position. Separate demo data from online data.
- Keep Play, Standings, and Schedule visible. Put the board and player names beside the move history and standings on desktop. Stack them on phones. Use a large square board, original clear pieces, coordinates, strong contrast, legible typography, and accessible names for controls. Make all visible text English.
- Let a host create a named league, choose a display name, and copy a private invite link or code. Let friends join with unique display names. Show the roster live. Keep a browser-specific seat so a refresh restores the correct player.
- Support 2–16 players. Only the host can start the season. Ask for the first Friday, Saturday, or Sunday, explain the roster lock, then create a single round robin with one round per week. Ensure each pair meets once, each player plays at most once per round, and colors are balanced. Give each player one bye if the group size is odd. Dates are advisory. Keep all rounds playable and games untimed.
- Let members choose a game from the schedule. Participants get their own color at the bottom, and other league members can watch. Support click/tap moves, mouse dragging, board flipping, legal destination hints, last-move highlights, check alerts, move history, and review controls. Prevent moves during review.
- Support castling, en passant, and all four promotion choices. End games on checkmate, resignation, stalemate, insufficient material, threefold repetition, the fifty-move rule, or a mutually agreed draw. Require confirmation for resignation. Make final results immutable.
- Recalculate the standings from completed games. Show games played, wins, draws, losses, and points. Score wins as 1, draws as 0.5, losses and byes as 0. Sort by points, wins, then name. Keep the schedule and standings synchronized in every connected browser.

## Reliability and deployment

Treat the Node.js server as authoritative. Validate membership, assigned color, current turn, game status, expected move count, and move legality on every move. Derive results on the server. Keep full move histories so repetition still works after a restart. Save before broadcasting and resynchronize on reconnect. Use unpredictable invite codes and separate private seat tokens. Never broadcast seat secrets, store raw tokens on the server, or commit databases or credentials.

Include scripts for development, tests, production build and start. Document the required Node version, persistent disk, environment variables, public HTTPS URL, WebSocket support, and how to push to GitHub. Include an optional GitHub Actions workflow for Pages with repository subpath support. Explain that GitHub Pages serves static files and the Node.js process must run elsewhere.

## Acceptance checks

1. In two browser profiles, create a league, join by invite, start a season, and play 1. f3 e5 2. g4 Qh4#. Both players see a Black win and the same standings.
2. Refresh, disconnect and reconnect, then restart the server with the same database. Verify the seats, moves, and score remain correct.
3. Reject an illegal move, a duplicate move, a spectator move, a non-host start, and a late join. Confirm an offered draw requires the opponent's consent.
4. Test scheduling for every size from 2 through 16. Verify special moves and draw rules. Check mobile layout and GitHub Pages project paths.
5. Return the complete repository, exact launch commands, deployment steps, test results, and remaining limitations. Identify any hosting steps that still require an account or payment. Do not claim a public deployment without a verified live URL.
