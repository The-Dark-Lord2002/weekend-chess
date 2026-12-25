import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
import { api } from "../server/api.js";
import { generateKey } from "../src/online.js";
import { avatars, avatarId } from "../src/avatars.js";

test("the avatar catalog has stable IDs and preserves legacy seat portraits", () => {
  assert.equal(avatars.length, 12);
  assert.equal(new Set(avatars).size, 12);
  for (const id of avatars) assert.equal(avatarId(id), id);
  for (let seat = 0; seat < 32; seat++)
    assert.equal(avatarId(undefined, seat), avatars[seat % 6]);
  for (const invalid of [
    "",
    "Blue",
    "https://example.com/image",
    ["owl"],
    null,
    2,
    {},
  ])
    assert.equal(avatarId(invalid, 2), "blue");
});

for (const mode of ["duel", "league"]) {
  test(
    mode +
      " keeps each player's selected avatar across joins and returning seats",
    async (t) => {
      const app = createApp({ file: ":memory:" });
      t.after(() => app.close());
      const host = generateKey(),
        guest = generateKey();
      const room = await api(app.db, {
        type: "create",
        name: "A",
        avatar: "owl",
        token: host,
        mode,
        league: "Club",
      });
      const { code } = room.league;
      assert.equal(room.league.players[0].avatar, "owl");
      const joined = await api(app.db, {
        type: "join",
        code,
        token: guest,
        name: "B",
        avatar: "mint",
      });
      const ids = (result) => result.league.players.map((p) => p.avatar);
      assert.deepEqual(ids(joined), ["owl", "mint"]);
      const returning = await api(app.db, {
        type: "resume",
        code,
        token: host,
        avatar: "fox",
      });
      assert.deepEqual(ids(returning), ["owl", "mint"]);
      const retry = await api(app.db, {
        type: "join",
        code,
        token: guest,
        name: "C",
        avatar: "fox",
      });
      assert.deepEqual(ids(retry), ["owl", "mint"]);
      assert.equal(retry.player, joined.player);
      if (mode === "league") {
        const other = await api(app.db, {
          type: "join",
          code,
          token: generateKey(),
          name: "C",
          avatar: "https://example.com/picture",
        });
        assert.deepEqual(ids(other), ["owl", "mint", "blue"]);
      }
    },
  );
}
