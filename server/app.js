import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createServer } from "node:http";
import express from "express";
import { api } from "./api.js";

export function createApp({ file = "data/weekend-v2.db" } = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const sqlite = new DatabaseSync(file);
  sqlite.exec("PRAGMA journal_mode=WAL;");
  if (
    !sqlite
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='leagues'",
      )
      .get()
  )
    sqlite.exec(
      readFileSync(
        new URL("../drizzle/0000_leagues.sql", import.meta.url),
        "utf8",
      ),
    );
  const db = {
    prepare: (sql) => ({
      bind: (...args) => ({
        first: () => sqlite.prepare(sql).get(...args),
        run: () => ({ meta: sqlite.prepare(sql).run(...args) }),
      }),
    }),
  };
  const app = express();
  app.disable("x-powered-by");
  app.get("/health", (_, res) => res.json({ ok: true }));
  app.post("/api/league", express.json({ limit: "4kb" }), async (req, res) => {
    res.set("Cache-Control", "no-store").json(await api(db, req.body));
  });
  app.use(express.static(resolve("dist/client")));
  const server = createServer(app);
  return {
    server,
    db,
    close: () =>
      new Promise((resolve) =>
        server.close(() => {
          sqlite.close();
          resolve();
        }),
      ),
  };
}
