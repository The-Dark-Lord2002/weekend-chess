import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const env = process.env;

function requireEnv(name) {
  const v = env[name];
  if (!v) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

export const config = {
  env: env.NODE_ENV || 'development',
  isProd: env.NODE_ENV === 'production',
  port: Number(env.PORT || 4000),
  clientUrl: env.CLIENT_URL || 'http://localhost:5173',
  corsOrigins: (env.CORS_ORIGINS || env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jwtSecret: env.JWT_SECRET || (env.NODE_ENV === 'production' ? requireEnv('JWT_SECRET') : 'dev-secret-change-me'),
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: Number(env.BCRYPT_ROUNDS || 10),
  // When DATABASE_URL is set (Supabase/Postgres), the Prisma repository is
  // used; otherwise the server falls back to an in-memory repository with the
  // same interface so the app runs and tests pass without Postgres installed.
  databaseUrl: env.DATABASE_URL || null,
  usePrisma: Boolean(env.DATABASE_URL),
  sharedDir: path.resolve(__dirname, '../../shared'),
  email: {
    enabled: Boolean(env.SMTP_HOST && env.SMTP_USER),
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.EMAIL_FROM || 'Weekend Chess League <no-reply@weekendchessleague.app>',
  },
  rateLimit: {
    windowMs: Number(env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
    max: Number(env.RATE_LIMIT_MAX || 300),
    authMax: Number(env.RATE_LIMIT_AUTH_MAX || 20),
  },
  clock: {
    // Server flags a player whose clock hits zero even if they disconnect.
    tickIntervalMs: 500,
  },
};
