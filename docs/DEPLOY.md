# Deployment

The online app runs at [Weekend Chess](https://weekend-chess-club.silkymaple1024.chatgpt.site/). The GitHub Pages branch opens that site because the league API and database require a server. The old same-device practice board is available by adding `?practice` to the Pages address. The main branch runs tests and builds on GitHub Actions. Changes to main need a separate release to the live server.

## Managed site

The website uses a Cloudflare Worker and a D1 database named by the binding `DB`. Keep the managed project ID and storage configuration in the Sites checkout. The public source intentionally omits the private checkout configuration. Build with `npm ci`, `npm test`, and `npm run build:site`. The Worker entry point is `dist/server/index.js`. It includes the complete client. Keep the migration in `drizzle/` and append new migrations for future changes. Publish the release from the same Sites project so players keep their leagues.

## Self-hosting

A Node 24 installation can serve the website and API using SQLite. The repository Dockerfile also builds this version.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://localhost:3000. Host behind HTTPS for public access. Use one process and persist the database and SQLite sidecars in the same folder. Set `DB_PATH` to a new database file on a writable volume, such as `/app/data/weekend-v2.db`. The previous Socket.IO project's SQLite file uses a different schema. Keep it separate.

Check `/health` and use four separate browser profiles to test an invitation. Each player should save a private sign-in link. A new host or database does not automatically transfer leagues or sign-ins.
