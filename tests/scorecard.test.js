import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName, decodePDFRawStream } from "pdf-lib";
import { standings } from "../src/league.js";
import { createScorecard } from "../src/scorecard.js";
import { play, expire } from "../server/clocks.js";
import { launch } from "../server/tournaments.js";
import { catalogs } from "../src/i18n.js";

function event(n = 4) {
  const players = Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: "Guest " + (i + 1),
  }));
  const l = {
    players,
    name: "Club finals",
    code: "SECRET-INVITE",
    format: "single",
    scoring: "chess",
    start: "2025-01-03",
    token: "PRIVATE-SEAT",
  };
  launch(l, Date.UTC(2026, 3, 18, 14, 30));
  return l;
}
function finish(l) {
  for (const g of l.games) {
    g.result = g.white < g.black ? "1–0" : "0–1";
    g.startedAt = l.startedAt + 60000;
    g.endedAt = l.startedAt + 90000 + 60000 * g.id;
  }
}
function pageText(page) {
  const refs = page.node.Contents().asArray();
  return refs
    .map((ref) =>
      Buffer.from(
        decodePDFRawStream(page.doc.context.lookup(ref)).decode(),
      ).toString("latin1"),
    )
    .join("")
    .matchAll(/<([0-9A-Fa-f]+)> Tj/g)
    .map(([, hex]) => Buffer.from(hex, "hex").toString("latin1"))
    .toArray()
    .join("\n");
}
const options = { locale: "en", zone: "Asia/Tehran" };
test("timestamps are set from play and clock expiry rather than the export time", () => {
  const l = event(2),
    g = l.games[0];
  play(
    l,
    g,
    g.white,
    { type: "move", ply: 0, from: "e2", to: "e4" },
    l.startedAt + 20,
  );
  play(l, g, g.black, { type: "resign", ply: 1 }, l.startedAt + 44);
  assert.equal(g.startedAt, l.startedAt + 20);
  assert.equal(g.endedAt, l.startedAt + 44);
  const timed = event(2),
    clocked = timed.games[0];
  timed.control = { base: 60000, inc: 0 };
  for (const id of [clocked.white, clocked.black])
    play(timed, clocked, id, { type: "ready", ply: 0 }, timed.startedAt);
  expire(timed, timed.startedAt + 100000);
  assert.equal(clocked.startedAt, timed.startedAt + 4000);
  assert.equal(clocked.endedAt, timed.startedAt + 64000);
  const forfeit = event(2);
  play(
    forfeit,
    forfeit.games[0],
    1,
    { type: "forfeit", absent: "black", ply: 0 },
    forfeit.startedAt + 3000,
  );
  assert.equal(forfeit.games[0].startedAt, undefined);
  assert.equal(forfeit.games[0].endedAt, forfeit.startedAt + 3000);
});

test("PDF is gated on completion and covers 32 players, exact local day and time, and only the homepage", async () => {
  const l = event(32);
  await assert.rejects(createScorecard(l, standings(l), options));
  finish(l);
  const bytes = await createScorecard(l, standings(l), options);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getTitle(), "Weekly Chess");
  assert.equal(doc.getSubject(), l.name);
  const page = doc.getPage(0),
    text = pageText(page);
  assert.match(text, /Sat, Apr 18, 2026, 18:00 GMT\+3:30/);
  assert.equal((text.match(/Guest \d+/g) ?? []).length, 32);
  assert.doesNotMatch(text, /PRIVATE-SEAT|SECRET-INVITE|#seat|#join/);
  const links = page.node.Annots();
  assert.equal(links.size(), 1);
  assert.equal(
    links
      .lookup(0)
      .lookup(PDFName.of("A"))
      .lookup(PDFName.of("URI"))
      .decodeText(),
    "https://weekend-chess-club.silkymaple1024.chatgpt.site/",
  );
});

test("optional game pages preserve half points, shared places and unknown legacy times", async () => {
  const l = event(7);
  for (const g of l.games) g.result = "½–½";
  delete l.startedAt;
  const doc = await PDFDocument.load(
    await createScorecard(l, standings(l), { ...options, details: true }),
  );
  assert.equal(doc.getPageCount(), 3);
  const [first, second, third] = doc.getPages().map(pageText);
  assert.match(first, /Scheduled start/);
  assert.match(first, /Fri, Jan 3, 2025/);
  assert.doesNotMatch(first, /GMT/);
  assert.equal((second.match(/Started/g) ?? []).length, 18);
  assert.equal((third.match(/Started/g) ?? []).length, 3);
  const two = event(2);
  two.games[0].result = "½–½";
  const shared = await PDFDocument.load(
    await createScorecard(two, standings(two), options),
  );
  assert.equal((pageText(shared.getPage(0)).match(/0\.5/g) ?? []).length, 2);
});
test("PDF headings are translated in all catalogs", () => {
  for (const c of Object.values(catalogs))
    for (const label of [
      "Rank",
      "Points",
      "Result",
      "Started",
      "Ended",
      "Scheduled start",
      "Game results",
    ])
      assert.ok(c[label]);
});
