// Weekend Chess League — API + Socket.IO server entrypoint.

import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { createRepository } from './services/repository.js';
import { GameManager } from './services/gameManager.js';
import { createMailer } from './services/mailer.js';
import { createApiRouter } from './routes/api.js';
import { attachSockets } from './sockets/index.js';
import { createAuthController } from './controllers/authController.js';
import { createLeagueController } from './controllers/leagueController.js';
import { createMatchController } from './controllers/matchController.js';
import { createUserController, createNotificationController } from './controllers/userController.js';

async function main() {
  const app = express();
  const httpServer = http.createServer(app);

  app.set('trust proxy', 1);
  app.use(cors({
    origin(origin, cb) {
      // allow same-origin/no-origin (mobile apps, curl) and configured origins
      if (!origin || config.corsOrigins.includes(origin) || config.corsOrigins.includes('*')) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '100kb' }));

  const repo = await createRepository();
  const mailer = createMailer({ ...config.email, clientUrl: config.clientUrl });
  const gameManager = new GameManager(repo, {});
  const controllers = {
    auth: createAuthController(repo, mailer),
    leagues: createLeagueController(repo, gameManager ? (userId, n) => sockets.notifyUser(userId, n) : async (userId, n) => {
      // fallback notifier when sockets aren't attached yet
      await repo.addNotification({ userId, type: n.type, title: n.title, body: n.body, link: n.link });
    }, gameManager),
    match: null,
    users: createUserController(repo),
    notifications: createNotificationController(repo),
  };

  // Sockets must be attached before match controller so notifyUser is live.
  const sockets = attachSockets(httpServer, { repo, gameManager, config });
  controllers.leagues = createLeagueController(repo, sockets.notifyUser, gameManager);
  controllers.match = createMatchController(repo, gameManager, sockets.notifyUser);

  app.use('/api', createApiRouter({ repo, controllers, gameManager }));

  // In production the built frontend is served statically by this server.
  if (config.isProd) {
    const path = await import('node:path');
    const clientDist = path.resolve(process.cwd(), '../client/dist');
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // 404 for API
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // Central error handler
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status === 500) console.error('[error]', err);
    res.status(status).json({ error: err.message || 'Internal server error' });
  });

  // Restore in-progress games after a restart
  await gameManager.restoreLiveMatches();

  httpServer.listen(config.port, () => {
    console.log(`♟ Weekend Chess League server listening on :${config.port}`);
    console.log(`   storage: ${config.usePrisma ? 'PostgreSQL (Prisma)' : 'in-memory (set DATABASE_URL for Postgres)'}`);
    console.log(`   client origin: ${config.corsOrigins.join(', ')}`);
  });
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
