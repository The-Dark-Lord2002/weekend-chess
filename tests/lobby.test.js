import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
import { api } from "../server/api.js";
import { generateKey } from "../src/online.js";

const hour = 3600000;
const start = 1735000000000;
for (const mode of ["duel", "league"]) {
  test(mode + " expires after one hour even with host refreshes", async (t) => {
    const app = createApp({ file: ":memory:" });
    t.after(() => app.close());
    const host = generateKey();
    const room = await api(
      app.db,
      { type: "create", name: "A", mode, league: "Club", token: host },
      start,
    );
    const { code, expiresAt } = room.league;
    assert.equal(expiresAt, start + hour);
    const before = await api(
      app.db,
      { type: "resume", token: host, code },
      expiresAt - 1,
    );
    assert.equal(before.league.expiresAt, expiresAt);
    for (const action of [
      { type: "join", name: "B", token: generateKey() },
      { type: "resume", token: host, rev: 1, delta: true },
    ]) {
      const late = await api(app.db, { ...action, code }, start + hour);
      assert.equal(late.expired, true);
      assert.ok(late.error);
      assert.equal(late.league, undefined);
    }
  });
  test(
    mode + " first guest cancels expiry even before play starts",
    async (t) => {
      const app = createApp({ file: ":memory:" });
      t.after(() => app.close());
      const token = generateKey();
      const room = await api(
        app.db,
        { type: "create", name: "A", mode, league: "Club", token },
        start,
      );
      const { code } = room.league;
      const join = async (name, now) =>
        api(app.db, { type: "join", name, code, token: generateKey() }, now);
      assert.ok((await join("B", start + hour - 1)).league);
      const saved = await api(
        app.db,
        { type: "resume", token, code },
        start + 2 * hour,
      );
      assert.equal(saved.league.expiresAt, undefined);
      assert.equal(saved.league.players.length, 2);
      if (mode === "league")
        assert.equal(
          (await join("C", start + 3 * hour)).league.players.length,
          3,
        );
    },
  );
}
