# Publish Weekend Chess from GitHub

## Choose a hosting setup

| Setup | Address to share | What you need |
| --- | --- | --- |
| A · One Node.js service (recommended) | `https://your-service.onrender.com` | GitHub repo, Node.js host, persistent disk |
| B · GitHub Pages + Node.js | `https://your-username.github.io/weekend-chess/` | The same backend and disk, plus GitHub Pages and Actions |

GitHub stores the source in both setups. Pages serves static HTML, CSS and JavaScript. The Node.js server validates moves, synchronizes players and saves results. **Uploading only the React build gives you a demo without online multiplayer.**

These instructions use Render as an example. Check current prices before creating a service. Render's persistent disks require a paid service. A free service with temporary storage can lose your standings after a restart or redeploy. An existing server with durable storage and WebSocket support also works. No hosting account, subscription or domain is included.

## 1. Put the project on GitHub

1. Unzip the download. Open the `weekend-chess` directory. You should see `package.json`, `src`, `server` and the hidden `.github` folder at this level.
2. Install [Git](https://git-scm.com/downloads) and [Node.js 24 LTS](https://nodejs.org/). Run `node -v` to confirm version 24.
3. Sign in to GitHub and [create an empty repository](https://github.com/new) called `weekend-chess`. Leave the automatic README, license and .gitignore options unchecked. For Pages on GitHub Free, use a public repository. Private repository Pages availability depends on your plan.
4. Open a terminal in the extracted project directory. Replace `YOUR-USERNAME` with your GitHub username.

```sh
npm ci
npm test
npm run build
git init -b main
git add .
git status
git commit -m "Add Weekend Chess league"
git remote add origin https://github.com/YOUR-USERNAME/weekend-chess.git
git push -u origin main
```

Sign in when Git prompts you. Check that the repository root contains `package.json` and `.github/workflows/pages.yml`. Keep `data/`, `.env`, `node_modules/`, and `dist/` out of Git. The included .gitignore does this for the default locations.

If you prefer GitHub Desktop, create a local repository from the extracted folder, commit all project files, then use **Publish repository**. Use only one method to create the remote repository.

## 2. Run the server for either setup

In the [Render dashboard](https://dashboard.render.com/), choose **New → Web Service** and connect your GitHub repository. Select the **Node** runtime explicitly if the dashboard detects the optional Dockerfile.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root directory | Leave blank if package.json is at the repository root |
| Runtime | Node |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check | `/health` |
| Node version | `NODE_VERSION=24` or a supported 24.x release |
| Instance count | 1 |
| Persistent disk mount | `/var/data` |
| Environment variable | `DB_PATH=/var/data/weekend.db` |

Attach the persistent disk to the web service. **Setting DB_PATH alone does not provision storage.** Leave `PORT` to the host. Leave `VITE_SERVER_URL` unset on this service. For setup A, leave `CLIENT_ORIGIN` unset unless your proxy rewrites Host, in which case use the exact public origin, e.g. `https://your-service.onrender.com`.

Deploy and wait for a healthy service. Open `https://your-service.onrender.com/health` using the assigned domain. Expect `{"ok":true}`. Open the site root and confirm the demo board appears.

**For setup A, you're ready to test.** Go to step 4. The included Pages workflow skips deployment while the GitHub variable `VITE_SERVER_URL` is absent.

## 3. Optional GitHub Pages frontend

Use these steps only for setup B.

1. In your Node.js hosting dashboard, set `CLIENT_ORIGIN` to `https://YOUR-USERNAME.github.io` with your actual lowercase username. Omit the repository path and trailing slash. Redeploy the server. For a custom domain, use its exact HTTPS origin instead.
2. In your GitHub repository, open **Settings → Pages → Build and deployment**. Select **GitHub Actions** as the source.
3. Open **Settings → Secrets and variables → Actions → Variables**. Create a **repository variable** called `VITE_SERVER_URL` with your public server origin, e.g. `https://your-service.onrender.com`. Omit `/health` and any trailing slash. This URL is public. Never put a secret in a VITE variable.
4. Open **Actions → Deploy Weekend Chess to GitHub Pages → Run workflow** and select `main`. Adding the variable alone does not trigger a push. Later pushes to main automatically run the workflow.
5. Look for the deployed URL in the workflow summary or **Settings → Pages**. Open `https://YOUR-USERNAME.github.io/weekend-chess/`. Relative assets and hash-based invitations preserve the project path.
6. Use **only the Pages URL** to create and join your league. Browser storage is separate on the backend domain. Choose the final URL before inviting friends. Other sites on the same origin can access its browser storage, so use a trusted GitHub account or a dedicated domain.

## 4. Verify before the first weekend

Use two normal browser profiles or two devices. Keep the second device on a different network if you want to test access outside your home.

- [ ] Create a test league as Alex. Copy the invitation from **Invite**.
- [ ] Join as Sam on the second device. Confirm both names appear for Alex.
- [ ] Have Alex start the league on a weekend date. Check that Sam sees a board without refreshing.
- [ ] Alex moves f2 to f3, Sam moves e7 to e5, Alex moves g2 to g4, and Sam moves d8 to h4. Each move should appear on both screens.
- [ ] Check that Sam has one point, Alex has zero, and the result is 0–1.
- [ ] Reload both browsers. Restart the service with its disk attached and confirm both seats and the result return.
- [ ] Create a fresh league for your friends. Invite everyone **before** starting the season.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Board works, but Create league fails | Visit the backend /health URL. Verify WebSockets are allowed and the server is awake. Retry after a cold start. |
| Pages deployment skipped | Check the repository variable name and rerun the workflow on main. |
| Blank page or missing files | Confirm you deployed the built dist folder using the workflow and opened the correct repository URL. |
| Connection blocked | Verify HTTPS on both hosts. CLIENT_ORIGIN must match the browser origin exactly, without a path. Rebuild Pages after changing VITE_SERVER_URL. |
| A friend sees a locked league | Joining closes after Start league. Existing players return using their original browser. A new roster requires a new league. |
| League missing after a restart | Check the disk mount and DB_PATH. Restore a database backup if available. |
| Seat lost | Return to the original browser, device and URL. Clearing browser data loses that seat. There is no recovery flow. |

## Other hosting options

For a server you control, the included Dockerfile serves both the frontend and backend.

```sh
docker build -t weekend-chess .
docker run -d --name weekend-chess --restart unless-stopped -p 127.0.0.1:3000:3000 -v weekend-data:/app/data weekend-chess
```

Put an HTTPS reverse proxy with WebSocket support in front of localhost port 3000, preserve the public Host header, and route both `/` and `/socket.io/` to that service. Keep the named volume across upgrades. This option needs Docker and a public server with a domain or equivalent HTTPS access.

## Useful references

- [GitHub Pages overview](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [Custom GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [Render web services](https://render.com/docs/web-services)
- [Render persistent disks](https://render.com/docs/disks)
- [Render WebSockets](https://render.com/docs/websocket)
