export const formats = {
  single: "Round-robin",
  return: "Home and away",
  swiss: "Swiss",
  knockout: "Knockout",
  groups: "Groups + knockout",
  arena: "Arena",
};
export const presets = [
  ["UltraBullet", ["¼+0", 15, 0], ["½+0", 30, 0]],
  ["Bullet", ["1+0", 60, 0], ["1+1", 60, 1], ["2+1", 120, 1]],
  ["Blitz", ["3+0", 180, 0], ["3+2", 180, 2], ["5+0", 300, 0], ["5+3", 300, 3]],
  [
    "Rapid",
    ["10+0", 600, 0],
    ["10+5", 600, 5],
    ["15+10", 900, 10],
    ["25+0", 1500, 0],
  ],
  [
    "Classical",
    ["30+0", 1800, 0],
    ["30+20", 1800, 20],
    ["60+0", 3600, 0],
    ["90+30", 5400, 30],
  ],
  ["Daily", ["1 day", 86400, 0], ["3 days", 259200, 0], ["7 days", 604800, 0]],
];
export function timeControl({ time = "off", minutes, increment }) {
  if (time === "off") return null;
  if (time === "custom") {
    minutes = Number(minutes);
    increment = Number(increment);
    if (
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 180 ||
      !Number.isInteger(increment) ||
      increment < 0 ||
      increment > 120
    )
      throw Error("Choose 1–180 minutes and 0–120 seconds of increment.");
    return {
      label: "Custom",
      key: minutes + "+" + increment,
      base: minutes * 60000,
      inc: increment * 1000,
    };
  }
  for (const [label, ...list] of presets) {
    for (const [key, base, inc] of list)
      if (time === key)
        return {
          label,
          key,
          base: base * 1000,
          inc: inc * 1000,
          daily: label === "Daily",
        };
  }
  throw Error("Choose a valid clock.");
}
export const clockName = (c) =>
  c ? c.label + " · " + c.key + (c.daily ? " per move" : "") : "Untimed";
export const formatName = (l) =>
  l.duel
    ? "1 vs 1"
    : formats[l.format] || (l.twice ? formats.return : formats.single);
export const swissMax = (n) => Math.min(10, Math.floor(n / 2));
export const swissDefault = (n) => Math.min(6, swissMax(n));
export function groupPlan(n) {
  const count = Math.max(2, Math.ceil(n / 5));
  const size = Math.ceil(n / count);
  const spots = 2 ** Math.ceil(Math.log2(count + 1));
  return { count, spots, rounds: size - 1 + (size % 2) };
}
export function description(format, n, rounds, duration) {
  if (format === "swiss")
    return (
      rounds +
      " rounds · " +
      rounds * Math.floor(n / 2) +
      " matches. Similar scores pair after each round. No repeats."
    );
  if (format === "arena")
    return (
      duration +
      " minutes. Queue for as many games as you like. Only results before the deadline count."
    );
  if (format === "groups") {
    const { count, spots } = groupPlan(n);
    return (
      count +
      " groups · " +
      spots +
      " playoff seats. Group winners and the best runners-up advance."
    );
  }
  if (format === "knockout")
    return (
      Math.ceil(Math.log2(n)) +
      " stages · Lose once and you’re out. Draws replay with colors swapped."
    );
  const legs = format === "return" ? 2 : 1;
  return (
    (n - 1 + (n % 2)) * legs +
    " rounds · " +
    (n * (n - 1) * legs) / 2 +
    " matches · " +
    (legs === 2
      ? "Play each opponent with both colors."
      : "Everyone plays once against each opponent.")
  );
}
export const isDone = (l) =>
  l.format === "arena"
    ? !!l.closed
    : l.games.length > 0 && l.games.every((g) => g.result);
export const onMove = (g) => (g.moves.length % 2 ? "black" : "white");
export const winner = (g) =>
  g.result === "1–0" ? g.white : g.result === "0–1" ? g.black : null;
export function remaining(g, color, now) {
  return Math.max(
    0,
    g.clock[color] -
      (g.result || onMove(g) !== color ? 0 : Math.max(0, now - g.clock.since)),
  );
}
export function displayTime(ms) {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  if (ms < 10000)
    return (
      "0:" + pad(Math.floor(ms / 1000)) + "." + Math.floor((ms % 1000) / 100)
    );
  return (
    (secs >= 3600
      ? Math.floor(secs / 3600) + ":" + pad(Math.floor(secs / 60) % 60)
      : pad(Math.floor(secs / 60))) +
    ":" +
    pad(secs % 60)
  );
}
