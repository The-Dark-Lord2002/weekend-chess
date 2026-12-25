import {
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFOperator,
  PDFString,
  StandardFonts,
  rgb,
} from "pdf-lib";
import { awardsReady, cupFor } from "./awardRules.js";
import { formatName } from "./competition.js";
import { direction, translator } from "./i18n.js";

// Never copy the current location. It may contain a private seat key.
const homepage = "https://weekend-chess-club.silkymaple1024.chatgpt.site/";
const width = 595;
const metal = {
  gold: "BD801B",
  silver: "74899D",
  bronze: "A65B2B",
  copper: "C46A50",
  iron: "586C75",
};
const ink = "142F27",
  green = "106145",
  dark = "0A3D30",
  muted = "47655A",
  paper = "FFFFFF",
  gold = "FFDA83";
const color = (hex) =>
  rgb(...hex.match(/../g).map((x) => parseInt(x, 16) / 255));
const rook =
  "M0 0 H7 V8 H13 V0 H21 V8 H27 V0 H34 V13 L28 18 H6 L0 13 Z M7 21 H27 L29 30 H5 Z M4 33 H30 L34 39 H0 Z";
const trophy =
  "M4 1H16V3H20C20 8 18 11 14 11Q13 13 11 13V16H15V19H5V16H9V13Q7 13 6 11C2 11 0 8 0 3H4ZM4 5H2Q2 8 5 9ZM16 5L15 9Q18 8 18 5Z";

function dateLabels(locale, zone) {
  const options = {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  };
  const time = new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "shortOffset",
  });
  const day = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  // Reuse localized dates across same-day games. Keeping clock digits as
  // separate PDF text avoids thousands of unique images in a large club.
  const localDay = new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: zone,
  });
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "shortOffset",
  });
  return {
    stamp: (ms) => (Number.isFinite(ms) ? time.format(ms) : "—"),
    localDay,
    clock,
    scheduled: (date) => day.format(new Date(date + "T12:00:00Z")),
  };
}

// The standard PDF fonts cover Western text. For other scripts the device's
// text shaper preserves joins, ligatures, emoji and right-to-left names.
// Cache the small transparent labels for repeated players in the game log.
function labels(doc, font, bold) {
  const supported = new Set(font.getCharacterSet());
  const images = new Map();
  async function shaped(text, weight, fill) {
    const key = JSON.stringify([text, weight, fill]);
    if (images.has(key)) return images.get(key);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const style = weight + " 60px system-ui, sans-serif";
    ctx.font = style;
    const metric = ctx.measureText(text);
    canvas.width = Math.ceil(metric.width) + 24;
    canvas.height = 120;
    ctx.font = style;
    ctx.fillStyle = "#" + fill;
    ctx.direction = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text)
      ? "rtl"
      : "ltr";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, canvas.width / 2, 80);
    const image = await doc.embedPng(canvas.toDataURL("image/png"));
    images.set(key, image);
    return image;
  }
  return async (
    page,
    value,
    x,
    top,
    size,
    max,
    fill = ink,
    face = font,
    align = "left",
  ) => {
    const text = String(value)
      .normalize("NFC")
      .replace(/[\r\n\u2028\u2029]/g, " ");
    if (!text) return;
    const image = [...text].every((c) => supported.has(c.codePointAt(0)))
      ? null
      : await shaped(text, face === bold ? 700 : 500, fill);
    const units = image ? image.width / 60 : face.widthOfTextAtSize(text, 1);
    size = Math.min(size, max / units);
    const w = units * size;
    const left = x - (align === "right" ? w : align === "center" ? w / 2 : 0);
    const y = page.getHeight() - top - size * 0.34;
    if (!image) {
      page.drawText(text, { x: left, y, font: face, color: color(fill), size });
      return;
    }
    page.pushOperators(
      PDFOperator.of("BDC", [
        PDFName.of("Span"),
        doc.context.obj({ ActualText: PDFHexString.fromText(text) }),
      ]),
    );
    page.drawText(" ", { x: left, y, size, font: face });
    page.drawImage(image, {
      x: left,
      y: y - (40 * size) / 60,
      width: w,
      height: 2 * size,
    });
    page.pushOperators(PDFOperator.of("EMC"));
  };
}

export async function createScorecard(
  league,
  ranked,
  { locale, zone, details = false },
) {
  if (!awardsReady(league)) throw Error("Tournament is still open");
  const t = translator(locale);
  const rtl = direction(locale) === "rtl";
  const side = rtl ? "right" : "left";
  const pos = (x) => (rtl ? width - x : x);
  const { stamp, scheduled, localDay, clock } = dateLabels(locale, zone);
  const games = league.games.filter((g) => g.result && !g.void);
  const end =
    league.closed && league.deadline
      ? league.deadline
      : games.reduce(
          (last, g) =>
            Number.isFinite(g.endedAt) ? Math.max(last ?? 0, g.endedAt) : last,
          undefined,
        );
  const doc = await PDFDocument.create();
  doc.setTitle("Weekly Chess");
  doc.setAuthor("Weekend Chess");
  doc.setLanguage(locale);
  doc.setSubject(league.name);
  const [normal, bold, display] = await Promise.all(
    [
      StandardFonts.Helvetica,
      StandardFonts.HelveticaBold,
      StandardFonts.TimesRomanBold,
    ].map((f) => doc.embedFont(f)),
  );
  const label = labels(doc, normal, bold);
  const perPage = 18;
  const total = 1 + (details ? Math.ceil(games.length / perPage) : 0);
  let page;
  const rect = (x, top, w, h, fill) =>
    page.drawRectangle({
      x,
      y: page.getHeight() - top - h,
      width: w,
      height: h,
      color: color(fill),
    });
  const icon = (path, x, top, scale, fill) =>
    page.drawSvgPath(path, {
      x,
      y: page.getHeight() - top,
      scale,
      color: color(fill),
    });
  const write = (...args) => label(page, ...args);
  const cell = (
    value,
    x,
    top,
    size,
    max,
    fill = ink,
    face = normal,
    align = "center",
  ) => write(value, pos(x), top, size, max, fill, face, align);
  async function startPage(height, number) {
    page = doc.addPage([width, height]);
    rect(0, 0, width, 99, dark);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++)
        if ((i + j) % 2 === 0)
          rect(
            width - 200 + 25 * i,
            25 * j,
            25,
            25,
            [
              "0D4133",
              "104636",
              "104636",
              "154D3C",
              "154D3C",
              "19533F",
              "19533F",
              "19533F",
            ][i],
          );
    rect(0, 99, width, 3, "D3A149");
    rect(30, 26, 22, 2, gold);
    await write(
      number === 1 ? t("Final standings") : t("Game results"),
      61,
      27,
      12,
      310,
      gold,
      bold,
    );
    await write("Weekly Chess", 28, 63, 40, 360, paper, display);
    icon(rook, 478, 16, 1.66, gold);
    await write(league.name, pos(30), 127, 18, 531, ink, bold, side);
    const footer = height - 45;
    rect(29, footer, 537, 1, "D0DED6");
    icon(rook, 30, footer + 13, 0.43, green);
    await write("Weekend Chess", 53, footer + 22, 11, 101, green, bold);
    await write(homepage, 158, footer + 22, 10, 341, green, normal);
    await write(
      number + " / " + total,
      565,
      footer + 22,
      10,
      52,
      muted,
      bold,
      "right",
    );
    // Make the entire site name and printed URL tappable on every page.
    const action = doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [26, 5, 500, 40],
      Border: [0, 0, 0],
      A: { S: "URI", URI: PDFString.of(homepage) },
    });
    page.node.addAnnot(doc.context.register(action));
  }
  const row = Math.min(36, 534 / ranked.length);
  const tableTop = 208;
  const first = tableTop + 26;
  await startPage(first + row * ranked.length + 59, 1);
  const summary = [
    t(formatName(league)),
    t("{n} players", { n: ranked.length }),
    t("{n} games played", { n: games.length }),
  ];
  await cell(summary.join("  ·  "), 30, 149, 11, 530, green, bold, side);
  const hasStart = Number.isFinite(league.startedAt);
  const scheduledStart = !hasStart && !!league.start;
  const times = [
    [
      scheduledStart ? t("Scheduled start") : t("Started"),
      scheduledStart ? scheduled(league.start) : stamp(league.startedAt),
    ],
    [t("Ended"), stamp(end)],
  ];
  for (const [i, [key, value]] of times.entries()) {
    await cell(key, 30, 171 + i * 17, 10, 108, muted, bold, side);
    await cell(value, 148, 171 + i * 17, 11, 414, ink, normal, side);
  }
  rect(27, tableTop, 541, 26, green);
  const headers = [
    [t("Rank"), 61, 61],
    [t("Player"), 108, 215],
    [t("W"), 356, 40],
    [t("D"), 402, 40],
    [t("L"), 448, 40],
    [t("Points"), 524, 73],
  ];
  for (const [key, x, max] of headers)
    await cell(
      key,
      x,
      tableTop + 13,
      10,
      max,
      paper,
      bold,
      x === 108 ? side : "center",
    );
  for (const [i, p] of ranked.entries()) {
    const y = first + i * row,
      middle = y + row / 2;
    const shade = metal[cupFor(p.rank)];
    const size = Math.min(13, row * 0.62);
    rect(
      27,
      y,
      541,
      row,
      ["", "FFF5D9", "EFF4F9", "FFF0E3"][p.rank] || (i % 2 ? "F3F7F4" : paper),
    );
    const s = Math.min(0.91, row / 26);
    icon(trophy, pos(45) - 10 * s, middle - 10 * s, s, shade);
    await cell(p.rank, 76, middle, size, 29, ink, bold);
    await cell(p.name, 108, middle, size, 217, ink, bold, side);
    for (const [n, x] of [
      [p.w, 356],
      [p.d, 402],
      [p.l, 448],
    ])
      await cell(n, x, middle, size - 1, 39, muted);
    await cell(p.points, 524, middle, size + 1, 70, green, bold);
  }
  const names = new Map(ranked.map((p) => [p.id, p.name]));
  for (let offset = 0; details && offset < games.length; offset += perPage) {
    const chunk = games.slice(offset, offset + perPage);
    await startPage(228 + chunk.length * 34, offset / perPage + 2);
    rect(27, 144, 541, 25, green);
    for (const [key, x, max] of [
      [t("Game"), 56, 48],
      [locale === "en" ? "White" : t("white"), 182, 175],
      [t("Result"), 298, 54],
      [locale === "en" ? "Black" : t("black"), 440, 179],
    ])
      await write(key, x, 156, 10, max, paper, bold, "center");
    for (const [i, g] of chunk.entries()) {
      const y = 169 + i * 34;
      if (i % 2 === 0) rect(27, y, 541, 34, "F2F7F3");
      await write(g.id, 56, y + 16, 11, 44, muted, bold, "center");
      await write(
        names.get(g.white),
        182,
        y + 10,
        11,
        177,
        ink,
        bold,
        "center",
      );
      await write(g.result, 298, y + 10, 11, 53, green, bold, "center");
      await write(
        names.get(g.black),
        440,
        y + 10,
        11,
        199,
        ink,
        bold,
        "center",
      );
      for (const [key, ms, x] of [
        [t("Started"), g.startedAt, 84],
        [t("Ended"), g.endedAt, 333],
      ]) {
        const valid = Number.isFinite(ms);
        await write(
          key + " · " + (valid ? localDay.format(ms) : "—"),
          rtl ? x + 220 : x,
          y + 24,
          8.5,
          141,
          muted,
          normal,
          side,
        );
        if (valid)
          await write(
            clock.format(ms),
            rtl ? x : x + 220,
            y + 24,
            8.5,
            75,
            muted,
            normal,
            rtl ? "left" : "right",
          );
      }
    }
  }
  return doc.save();
}
