import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io } from "socket.io-client";
import { createApp } from "../server/app.js";

test("two browsers, host permissions, seat protection, checkmate, SQLite restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "chess-test-"));
  const file = join(dir, "test.db");
  let app;
  function boot() {
    app = createApp({ file });
    app.server.listen(0, "127.0.0.1");
    return new Promise((resolve) => app.server.once("listening", resolve));
  }
  const clients = [];
  function connect() {
    const socket = io("http://127.0.0.1:" + app.server.address().port, {
      transports: ["websocket"],
      reconnection: false,
    });
    clients.push(socket);
    return socket;
  }
  const send = (s, msg) => s.timeout(3000).emitWithAck("request", msg);
  await boot();
  t.after(async () => {
    for (const socket of clients) socket.disconnect();
    await app.close();
    rmSync(dir, { recursive: true });
  });
  const a = connect(),
    b = connect(),
    c = connect();
  const host = await send(a, {
    type: "create",
    league: "Friends",
    name: "Alex",
  });
  const { code } = host.league;
  assert.ok(host.token && !JSON.stringify(host.league).includes(host.token));
  const guest = await send(b, { type: "join", code, name: "Sam" });
  assert.equal(guest.league.players.length, 2);
  assert.ok(
    (await send(c, { type: "resume", code, token: guest.player })).error,
  );
  const start = { type: "start", code, start: "2026-02-07" };
  assert.ok((await send(b, start)).error);
  assert.ok((await send(a, { ...start, start: "2026-02-09" })).error);
  assert.ok((await send(a, start)).ok);
  assert.ok((await send(c, { type: "join", code, name: "Lee" })).error);
  const move = { type: "move", code, game: 1, ply: 0, from: "e2", to: "e4" };
  assert.ok((await send(b, move)).error);
  assert.ok((await send(c, move)).error);
  let ply = 0;
  for (const m of ["f2f3", "e7e5", "g2g4", "d8h4"]) {
    const client = ply % 2 ? b : a;
    const event = new Promise((resolve) =>
      (client === b ? a : b).once("state", resolve),
    );
    assert.ok(
      (
        await send(client, {
          ...move,
          ply,
          from: m.slice(0, 2),
          to: m.slice(2),
        })
      ).ok,
    );
    const state = await event;
    assert.equal(state.games[0].moves.length, ++ply);
    assert.equal(state.keys, undefined);
  }
  await app.close();
  await boot();
  const restored = await send(connect(), {
    type: "resume",
    code,
    token: host.token,
  });
  assert.equal(restored.player, host.player);
  assert.equal(restored.league.games[0].reason, "Checkmate");
  assert.equal(restored.league.games[0].result, "0–1");
});
