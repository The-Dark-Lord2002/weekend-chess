import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import express from "express";
import { Server } from "socket.io";
import { schedule, updateGame } from "../src/league.js";

const digest = (value) => createHash("sha256").update(value).digest("hex");
function clean(value, max) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > max ||
    /[\p{Cc}\p{Cf}]/u.test(value)
  )
    throw Error("Enter a name between 1 and " + max + " characters.");
  return value.trim();
}
export function createApp({ file = "data/weekend.db", origin } = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS leagues (code TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );
  const find = db.prepare("SELECT body FROM leagues WHERE code=?");
  const save = db.prepare("INSERT OR REPLACE INTO leagues VALUES (?,?)");
  function read(code) {
    if (typeof code !== "string" || !/^[0-9A-F]{12}$/.test(code))
      throw Error("Enter a 12-character league code.");
    const row = find.get(code);
    if (!row) throw Error("League not found. Check your code.");
    return JSON.parse(row.body);
  }
  const app = express();
  app.disable("x-powered-by");
  app.get("/health", (_, res) => res.json({ ok: true }));
  app.use(express.static(resolve("dist")));
  const server = createServer(app);
  const io = new Server(server, {
    maxHttpBufferSize: 4096,
    cors: origin ? { origin } : undefined,
    allowRequest(req, done) {
      const o = req.headers.origin;
      let same = false;
      try {
        same = new URL(o).host === req.headers.host;
      } catch {}
      done(null, !o || same || o === origin);
    },
  });
  io.on("connection", (socket) => {
    let seat;
    let events = [];
    socket.on("request", (msg, ack) => {
      if (typeof ack !== "function") return;
      try {
        events = events.filter((t) => Date.now() - t < 10000);
        if (events.length >= 35)
          throw Error("Slow down and try again in a moment.");
        events.push(Date.now());
        if (!msg || typeof msg.type !== "string")
          throw Error("Invalid request.");
        const { type } = msg;
        let record, player, token;
        if (type === "create" || type === "join" || type === "resume") {
          if (type === "create") {
            let code;
            do {
              code = randomBytes(6).toString("hex").toUpperCase();
            } while (find.get(code));
            record = {
              league: {
                code,
                name: clean(msg.league, 38),
                players: [],
                games: [],
              },
              keys: {},
            };
          } else record = read(msg.code);
          const { league, keys } = record;
          if (type === "resume") {
            player = typeof msg.token === "string" && keys[digest(msg.token)];
            if (!player)
              throw Error("Seat unavailable. Use the browser you joined with.");
          } else {
            if (league.games.length)
              throw Error(
                "The schedule is locked. Only existing members can return.",
              );
            if (league.players.length >= 16)
              throw Error("All 16 seats are taken.");
            const name = clean(msg.name, 22);
            if (
              league.players.some(
                (p) => p.name.toLowerCase() === name.toLowerCase(),
              )
            )
              throw Error("That name is taken.");
            player = randomBytes(8).toString("hex");
            token = randomBytes(32).toString("hex");
            keys[digest(token)] = player;
            league.players.push({ id: player, name });
            save.run(league.code, JSON.stringify(record));
          }
          if (seat) socket.leave(seat.code);
          seat = { player, code: league.code };
          socket.join(seat.code);
          if (type !== "resume") socket.to(seat.code).emit("state", league);
          return ack({ league, player, token });
        }
        if (!seat || seat.code !== msg.code)
          throw Error("Reconnect to this league first.");
        record = read(seat.code);
        const { league } = record;
        if (type === "start") {
          if (seat.player !== league.players[0].id)
            throw Error("Only the host can start the league.");
          if (league.games.length || league.players.length < 2)
            throw Error("Start once with at least two players.");
          const date = new Date(msg.start + "T12:00:00Z");
          if (
            !/^\d{4}-\d{2}-\d{2}$/.test(msg.start) ||
            !Number.isFinite(date.getTime()) ||
            date.toISOString().slice(0, 10) !== msg.start ||
            ![0, 5, 6].includes(date.getUTCDay())
          )
            throw Error("Pick a Friday, Saturday or Sunday.");
          league.start = msg.start;
          league.games = schedule(league.players);
        } else {
          const game = league.games.find((g) => g.id === msg.game);
          if (!game) throw Error("Unknown game.");
          updateGame(game, seat.player, msg);
        }
        save.run(league.code, JSON.stringify(record));
        io.to(seat.code).emit("state", league);
        ack({ ok: true });
      } catch (error) {
        ack({
          error: error.code
            ? "Server storage error. Please try again."
            : error.message,
        });
      }
    });
  });
  return {
    server,
    close: () =>
      new Promise((resolve) =>
        io.close(() => {
          db.close();
          resolve();
        }),
      ),
  };
}
