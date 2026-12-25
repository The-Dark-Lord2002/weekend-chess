import { avatarId } from "../src/avatars.js";
import { schedule } from "../src/league.js";

import { timeControl, swissMax } from "../src/competition.js";
import { settings, launch, arenaQueue } from "./tournaments.js";
import { expire, play } from "./clocks.js";
const EMPTY_ROOM_LIFETIME = 60 * 60 * 1000;
class GameError extends Error {}
function check(ok, message) {
  if (!ok) throw new GameError(message);
}
function clean(s, max) {
  check(
    typeof s === "string" &&
      s.trim() &&
      s.trim().length <= max &&
      !/[\p{Cc}\p{Cf}]/u.test(s),
    "Enter a name between 1 and " + max + " characters.",
  );
  return s.trim();
}
function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function digest(key) {
  check(
    typeof key === "string" && /^[a-f0-9]{64}$/.test(key),
    "Invalid seat. Use your private sign-in link.",
  );
  return hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
  );
}
async function handle(db, msg, now) {
  check(msg && typeof msg.type === "string", "Invalid request.");
  const key = await digest(msg.token);
  const { type } = msg;
  const code = type === "create" ? random(8).toUpperCase() : msg.code;
  check(
    typeof code === "string" && /^[A-F0-9]{16}$/.test(code),
    "Enter the 16-character code or paste the invite link.",
  );
  // Compare-and-swap prevents two simultaneous board updates from overwriting each other.
  for (let attempt = 0; attempt < 38; attempt++) {
    let data, rev, original, expired;
    if (type === "create") {
      const duel = msg.mode === "duel";
      const capacity = duel ? 2 : Number(msg.capacity ?? 4);
      check(
        Number.isInteger(capacity) && capacity >= 2 && capacity <= 32,
        "Choose 2 to 32 players.",
      );
      let options, control;
      try {
        options = settings(msg, capacity, duel);
        control = timeControl(msg);
        if (options.format === "arena" && (!control || control.daily))
          throw Error("Select a live clock for arena games.");
      } catch (e) {
        throw new GameError(e.message);
      }
      data = {
        league: {
          code,
          expiresAt: now + EMPTY_ROOM_LIFETIME,
          name: duel ? "1 vs 1 duel" : clean(msg.league, 38),
          duel,
          control,
          ...options,
          hostColor: duel
            ? ["white", "black"].includes(msg.color)
              ? msg.color
              : crypto.getRandomValues(new Uint8Array(1))[0] % 2
                ? "white"
                : "black"
            : undefined,
          players: [],
          games: [],
          capacity,
          twice: !duel && msg.format === "return",
        },
        keys: {},
      };
      rev = 0;
    } else {
      const row = await db
        .prepare("SELECT revision, body FROM leagues WHERE code=?")
        .bind(code)
        .first();
      check(row, "League not found. Check the invite code.");
      rev = row.revision;
      data = JSON.parse(row.body);
    }
    const { league, keys } = data;
    // Creation time is authoritative. Refreshing a seat never renews it.
    if (league.expiresAt != null && now >= league.expiresAt) {
      return {
        expired: true,
        error: "This room expired because nobody joined within an hour.",
      };
    }
    let player = keys[key];
    if (type === "create" || type === "join") {
      if (player) return { league, player, rev };
      check(
        !league.games.length && !league.start,
        "Play has started. Use your private sign-in link to return.",
      );
      check(
        league.players.length < league.capacity,
        "This league is full. Returning players can use their private sign-in link.",
      );
      const name = clean(msg.name, 22);
      check(
        !league.players.some(
          (p) => p.name.toLowerCase() === name.toLowerCase(),
        ),
        "That name is taken. Choose a different name or use your personal link.",
      );
      player = random(10);
      keys[key] = player;
      league.players.push({
        id: player,
        name,
        avatar: avatarId(msg.avatar, league.players.length),
      });
      // Commit the first guest and removal of the deadline in the same revision.
      if (league.players.length === 2) delete league.expiresAt;
      if (league.duel && league.players.length === 2) {
        const pair =
          league.hostColor === "white"
            ? league.players
            : [...league.players].reverse();
        league.games = schedule(pair);
        league.name = league.players.map((p) => p.name).join(" vs ");
      }
    } else {
      check(
        player,
        "Seat unavailable. Use your personal sign-in link or the original browser.",
      );
      const target = league.games.find((g) => g.id === msg.game);
      const previouslyOpen = target && !target.result;
      const changed = (expired = expire(league, now));
      if (type === "resume" && !changed)
        return msg.rev === rev ? { rev, player } : { league, player, rev };
      if (type === "resume" || (changed && previouslyOpen && target.result)) {
        // Commit clock expirations even if a late move triggered this read.
      } else if (type === "queue" || type === "leaveQueue") {
        try {
          arenaQueue(league, player, now, type === "queue");
        } catch (e) {
          throw new GameError(e.message);
        }
      } else if (
        [
          "rematch",
          "cancelRematch",
          "acceptRematch",
          "declineRematch",
        ].includes(type)
      ) {
        const last = league.games.at(-1);
        check(
          league.duel && last?.result && last.id === msg.game,
          "Finish the current duel first.",
        );
        if (type === "rematch") {
          check(!league.rematch, "A rematch is already pending.");
          league.rematch = player;
        } else {
          check(
            league.rematch &&
              (type === "cancelRematch") === (league.rematch === player),
            "No matching rematch request.",
          );
          if (type === "acceptRematch") {
            league.games.push({
              id: last.id + 1,
              round: last.round + 1,
              white: last.black,
              black: last.white,
              moves: [],
              offer: null,
              result: null,
            });
          }
          league.rematch = null;
        }
      } else if (type === "start") {
        check(!league.duel, "A duel starts when your opponent joins.");
        check(
          player === league.players[0].id,
          "Only the host can start the league.",
        );
        if (msg.early === true && !league.start && !league.games.length) {
          const count = league.players.length;
          check(
            count >=
              (league.format === "groups"
                ? 8
                : league.format === "swiss"
                  ? 4
                  : 2),
            "More players are needed for this format.",
          );
          check(
            msg.expected === count,
            "Roster changed. Check the latest list and confirm again.",
          );
          league.capacity = count;
          if (league.format === "swiss")
            league.rounds = Math.min(league.rounds, swissMax(count));
        }
        check(
          !league.start &&
            !league.games.length &&
            league.players.length === league.capacity,
          "Wait for every player before starting.",
        );
        const date = new Date(msg.start + "T12:00:00Z");
        check(
          /^\d{4}-\d{2}-\d{2}$/.test(msg.start) &&
            Number.isFinite(date.getTime()) &&
            date.toISOString().slice(0, 10) === msg.start,
          "Choose a valid date.",
        );
        league.start = msg.start;
        launch(league, now);
      } else {
        const game = league.games.find((g) => g.id === msg.game);
        check(game, "Unknown match.");
        try {
          if (type === "move") original = JSON.stringify(game);
          play(league, game, player, msg, now);
        } catch (e) {
          throw new GameError(e.message);
        }
      }
    }
    if (type === "move" && !league.games[msg.game - 1]?.result && !expired) {
      const index = msg.game - 1;
      const game = league.games[index];
      const path = "$.league.games[" + index + "]";
      // Persist one board only if neither its position nor its draw offer changed.
      const current = await db
        .prepare(
          "UPDATE leagues SET body=json_set(body,?,json(?),?,revision+1), revision=revision+1 WHERE code=? AND json_extract(body,?)=json(?) RETURNING revision,body",
        )
        .bind(
          path,
          JSON.stringify(game),
          path + ".updated",
          code,
          path,
          original,
        )
        .first();
      if (current)
        return {
          league: JSON.parse(current.body).league,
          player,
          rev: current.revision,
        };
      continue;
    }
    league.fullRev = rev + 1;
    const body = JSON.stringify(data);
    const result =
      rev === 0
        ? await db
            .prepare("INSERT INTO leagues(code,revision,body) VALUES (?,1,?)")
            .bind(code, body)
            .run()
        : await db
            .prepare(
              "UPDATE leagues SET body=?, revision=revision+1 WHERE code=? AND revision=?",
            )
            .bind(body, code, rev)
            .run();
    if (result.meta.changes === 1) return { league, player, rev: rev + 1 };
  }
  throw new GameError("The board changed. Please try again.");
}

export async function api(db, msg, now = Date.now()) {
  try {
    const reply = await handle(db, msg, now);
    // A client with a recent full roster needs only the changed boards.
    if (
      reply.league &&
      msg.delta === true &&
      ["resume", "move"].includes(msg.type) &&
      Number.isInteger(msg.rev) &&
      msg.rev >= reply.league.fullRev &&
      msg.rev < reply.rev
    ) {
      reply.boards = reply.league.games.filter((g) => g.updated > msg.rev);
      delete reply.league;
    }
    return { ...reply, serverTime: now };
  } catch (e) {
    if (e instanceof GameError) return { error: e.message };
    console.error("League storage failure", e.name);
    return { error: "Could not save your game. Try again in a moment." };
  }
}
