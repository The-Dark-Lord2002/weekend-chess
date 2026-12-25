import React, { useEffect, useState } from "react";
import {
  AlarmClock,
  Clock3,
  Flame,
  Hourglass,
  Timer,
  Trophy,
  Zap,
  CalendarDays,
  Settings2,
  Infinity as Unlimited,
  Users,
  ChevronRight,
  Check,
} from "lucide-react";
import {
  presets,
  formats,
  swissMax,
  swissDefault,
  groupPlan,
  formatName,
  displayTime,
  remaining,
  onMove,
  winner,
} from "./competition";
import { standings, roundDate } from "./league";

import { useLanguage } from "./Language";
function clockName(t, c) {
  if (!c) return t("Untimed");
  const key = c.daily ? t("{time} per move", { time: t(c.key) }) : c.key;
  return t(c.label) + " · " + key;
}
function description(t, format, n, rounds, duration) {
  if (format === "arena")
    return t(
      "{n} min. Play as often as you like. Only games finished in time count.",
      { n: duration },
    );
  if (format === "groups") {
    const { count, spots } = groupPlan(n);
    return (
      t("{n} groups · {m} playoff seats", { n: count, m: spots }) +
      " · " +
      t("Group winners and the best runners-up advance.")
    );
  }
  if (format === "knockout")
    return t(
      "{n} stages. One loss eliminates you. Replay draws with colors reversed.",
      { n: Math.ceil(Math.log2(n)) },
    );
  const legs = format === "return" ? 2 : 1;
  const swiss = format === "swiss";
  const r = swiss ? rounds : (n - 1 + (n % 2)) * legs;
  return (
    t("{n} rounds · {m} matches", { n: r, m: r * Math.floor(n / 2) }) +
    " · " +
    (swiss
      ? t("Similar scores pair after each round. No repeats.")
      : legs === 2
        ? t("Play each opponent with both colors.")
        : t("Everyone plays once against each opponent."))
  );
}
const icons = [
  Flame,
  Zap,
  Timer,
  Clock3,
  Hourglass,
  CalendarDays,
  Settings2,
  Unlimited,
];
const speeds = [...presets, ["Custom", ["custom"]], ["Untimed", ["off"]]];
function TimePicker({ arena }) {
  const { t } = useLanguage();
  const [selected, select] = useState(arena ? "3+2" : "off");
  const active = speeds.findIndex(([, ...items]) =>
    items.some((t) => t[0] === selected),
  );
  const [name, ...options] = speeds[active];
  const [, seconds, inc] = options.find(([k]) => k === selected);
  return (
    <fieldset className="speed">
      <legend>{t("Time control")}</legend>
      <div className="categories">
        {speeds.map(([title, first], i) => {
          const Icon = icons[i];
          if (arena && ["Daily", "Untimed"].includes(title)) return null;
          return (
            <button
              type="button"
              key={title}
              aria-pressed={i === active}
              onClick={() => select(first[0])}
            >
              <Icon />
              {t(title)}
            </button>
          );
        })}
      </div>
      <input type="hidden" name="time" value={selected} />
      {options.length > 1 && (
        <div className="choices">
          {options.map(([key]) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === selected}
              onClick={() => select(key)}
            >
              {t(key)}
            </button>
          ))}
        </div>
      )}
      {selected === "custom" ? (
        <div className="fields">
          <label>
            {t("Minutes")}
            <input
              name="minutes"
              type="number"
              min="1"
              max="180"
              required
              defaultValue="5"
            />
          </label>
          <label>
            {t("Increment (sec)")}
            <input
              name="increment"
              type="number"
              min="0"
              max="120"
              required
              defaultValue="3"
            />
          </label>
        </div>
      ) : (
        <p>
          {selected === "off"
            ? t("No clock. Play at your own pace.")
            : name === "Daily"
              ? t("{time} per move", { time: t(selected) }) +
                " · " +
                t("The timer resets after each move.")
              : t("{time} per player", {
                  time:
                    seconds < 60
                      ? t("{n} seconds", { n: seconds })
                      : t("{n} min", { n: seconds / 60 }),
                }) +
                " · " +
                (inc ? t("+{n}s per move", { n: inc }) : t("No increment"))}
        </p>
      )}
      {["Bullet", "UltraBullet"].includes(name) && (
        <small>
          {t(
            "Fast games are sensitive to connection speed. The server must receive your move before time runs out.",
          )}
        </small>
      )}
    </fieldset>
  );
}

export function Setup({ duel }) {
  const { t } = useLanguage();
  const [n, setN] = useState(4),
    [format, setFormat] = useState("single"),
    [rounds, setRounds] = useState(2),
    [duration, setDuration] = useState(60);
  function size(next) {
    setN(next);
    setRounds(swissDefault(next));
    if ((next < 8 && format === "groups") || (next < 4 && format === "swiss"))
      setFormat("single");
  }
  return (
    <>
      {!duel && (
        <>
          <div className="fields">
            <label>
              {t("Format")}
              <select
                value={format}
                name="format"
                onChange={(e) => {
                  const f = e.target.value;
                  if (f === "groups" && n < 8) size(8);
                  if (f === "swiss" && n < 4) size(4);
                  setFormat(f);
                }}
              >
                {Object.entries(formats).map(([v, s]) => (
                  <option key={v} value={v}>
                    {t(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Players incl. you")}
              <select
                name="capacity"
                value={n}
                onChange={(e) => size(Number(e.target.value))}
              >
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={i + 2}>
                    {t("{n} players", { n: i + 2 })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {format === "swiss" && (
            <label>
              {t("Rounds")}
              <select
                name="rounds"
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value))}
              >
                {Array.from({ length: swissMax(n) - 1 }, (_, i) => (
                  <option key={i}>{i + 2}</option>
                ))}
              </select>
            </label>
          )}
          {format === "arena" && (
            <label>
              {t("Arena duration")}
              <select
                name="duration"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                {[15, 30, 45, 60, 90, 120, 180].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {t("{n} min", { n: minutes })}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="summary">
            {description(t, format, n, rounds, duration)}
          </p>
          {format !== "knockout" && (
            <label>
              {t("Scoring")}
              <select
                key={format}
                name="scoring"
                defaultValue={
                  ["swiss", "arena"].includes(format) ? "chess" : "football"
                }
              >
                <option value="football">{t("Football · 3 / 1 / 0")}</option>
                <option value="chess">{t("Chess · 1 / ½ / 0")}</option>
              </select>
            </label>
          )}
        </>
      )}
      <TimePicker
        key={format === "arena" ? "arena" : "standard"}
        arena={format === "arena"}
      />
      {duel ? (
        <label>
          {t("Your color")}
          <select name="color" defaultValue="random">
            <option value="random">{t("Random")}</option>
            <option value="white">{t("White · Move first")}</option>
            <option value="black">{t("Black · Move second")}</option>
          </select>
        </label>
      ) : (
        <label>
          {t("League name")}
          <input
            name="league"
            dir="auto"
            required
            maxLength={38}
            placeholder={t("University Chess Club")}
          />
        </label>
      )}
    </>
  );
}
export function eventSummary(t, l) {
  return description(
    t,
    l.format || (l.twice ? "return" : "single"),
    l.capacity,
    l.rounds,
    l.duration,
  );
}
export function useTime(enabled, delay = 160) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => tick((x) => x + 1), delay);
    return () => clearInterval(id);
  }, [enabled, delay]);
  return Date.now() + serverOffset;
}
let serverOffset = 0;
export function calibrate(time) {
  if (Number.isFinite(time)) serverOffset = time;
}
export function Clock({ g, color, control, now }) {
  const { t } = useLanguage();
  const running = g.clock && !g.result && onMove(g) === color;
  const ms = g.clock ? remaining(g, color, now) : control.base;
  return (
    <span
      className={
        "clock" +
        (running ? " running" : "") +
        (running && ms <= 10000 ? " low" : "")
      }
      aria-label={t("Time left · {color}", { color: t(color) })}
      dir="ltr"
    >
      <Clock3 />
      {displayTime(ms)}
    </span>
  );
}
export function MatchStatus({ l, g, me, act, now, blocked }) {
  const { t } = useLanguage();
  if (!l.control || g.result) return null;
  const mine = [g.white, g.black].includes(me);
  const ready = g.ready?.id === me;
  return (
    <div className="checkin">
      <span>
        {g.clock
          ? now < g.clock.since
            ? t("Starts in {n}", { n: Math.ceil((g.clock.since - now) / 1000) })
            : clockName(t, l.control)
          : !mine
            ? t("Waiting for players")
            : ready
              ? l.control.daily
                ? t("Waiting for opponent")
                : t("Waiting for opponent") +
                  " · " +
                  t("{n} seconds", {
                    n: Math.max(0, Math.ceil((g.ready.until - now) / 1000)),
                  })
              : g.ready
                ? t("Opponent ready")
                : t("Both players must be ready")}
      </span>
      {mine && !g.clock && (
        <button
          className={ready ? "outline" : "primary"}
          disabled={blocked}
          onClick={() => act({ type: ready ? "unready" : "ready" })}
        >
          {ready ? t("Cancel") : t("Ready to play")}
        </button>
      )}
    </div>
  );
}
export function Arena({ l, me, request, busy, playing }) {
  const { t } = useLanguage();
  const now = useTime(!l.closed, 500);
  const queued = l.queue.find((q) => q.id === me);
  return (
    <section className="arenaStrip card">
      <div className="line">
        <AlarmClock />
        <b>
          {l.closed
            ? t("Arena finished")
            : t("{time} left", {
                time: displayTime(Math.max(0, l.deadline - now)),
              })}
        </b>
      </div>
      {!l.closed && !playing && (
        <>
          <span>
            {queued
              ? t("Looking for an opponent…")
              : t("The game starts four seconds after pairing.")}
          </span>
          <button
            className={queued ? "outline" : "primary"}
            disabled={busy}
            onClick={() =>
              request({ code: l.code, type: queued ? "leaveQueue" : "queue" })
            }
          >
            {queued ? t("Leave queue") : t("Find opponent")}
          </button>
        </>
      )}
      {playing && <span>{t("Only finished games count.")}</span>}
    </section>
  );
}
export function EventInfo({ league: l }) {
  const { t } = useLanguage();
  return (
    <div className="eventInfo">
      <span>
        <Trophy />
        {t(formatName(l))}
        {l.rounds ? " · " + t("{n} rounds", { n: l.rounds }) : ""}
      </span>
      <span>
        <Timer />
        {clockName(t, l.control)}
      </span>
      {!l.duel && l.format !== "knockout" && (
        <span>
          {l.scoring === "chess" ? "1 / ½ / 0" : "3 / 1 / 0"} {t("Pts")}
        </span>
      )}
    </div>
  );
}
export function stageLabel(t, size) {
  return size === 2
    ? t("Final")
    : size === 4
      ? t("Semifinals")
      : size === 8
        ? t("Quarterfinals")
        : t("Last {n}", { n: size });
}
export function Bracket({ l, who, openGame, short }) {
  const { t } = useLanguage();
  const stages = l.playoffs || [];
  return (
    <>
      {stages.length > 0 && (
        <section className="card bracket">
          <div className="cardHead row">
            <h3>
              <Trophy />
              {t("Playoffs")}
            </h3>
            {l.champion && (
              <b>{t("{name} wins", { name: who(l.champion).name })}</b>
            )}
          </div>
          {(short ? stages.slice(-1) : [...stages].reverse()).map((stage) => (
            <div key={stage.round} className="stage">
              <h4>{stageLabel(t, stage.remaining)}</h4>
              {stage.automatic.length > 0 && (
                <p>
                  {t("Advance by bye")} ·{" "}
                  {stage.automatic.map((id) => who(id).name).join(", ")}
                </p>
              )}
              {l.games
                .filter((g) => g.round === stage.round)
                .map((g) => (
                  <button
                    key={g.id}
                    onClick={() => openGame(g)}
                    className="fixture"
                  >
                    <span className={winner(g) === g.white ? "won" : ""}>
                      {who(g.white).name}
                    </span>
                    <strong>{g.result || t("vs")}</strong>
                    <span className={winner(g) === g.black ? "won" : ""}>
                      {who(g.black).name}
                    </span>
                    <ChevronRight />
                  </button>
                ))}
            </div>
          ))}
          <p className="foot">
            {t("Drawn games replay with colors reversed.")}
          </p>
        </section>
      )}
      {l.groups && (!short || !stages.length) && (
        <>
          <p>
            {t(
              "Qualify: {n} group winners and {m} runners-up. Ties for second are ranked by points per game, then win rate, then lots.",
              { n: l.groups.length, m: l.spots - l.groups.length },
            )}
          </p>
          <div className="schedule">
            {l.groups.map((ids, i) => {
              const rows = standings({
                players: ids.map(who),
                games: l.games.filter((g) => g.group === i),
                scoring: l.scoring,
              });
              return (
                <section className="card" key={i}>
                  <div className="cardHead row">
                    <h3>
                      <Users />
                      {t("Group {id}", { id: String.fromCharCode(65 + i) })}
                    </h3>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{t("Player")}</th>
                        <th>{t("W")}</th>
                        <th>{t("D")}</th>
                        <th>{t("L")}</th>
                        <th>{t("Pts")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((p) => (
                        <tr key={p.id}>
                          <td>{p.rank}</td>
                          <td>
                            {p.name}{" "}
                            {l.qualified?.includes(p.id) && (
                              <Check className="ready" />
                            )}
                          </td>
                          <td>{p.w}</td>
                          <td>{p.d}</td>
                          <td>{p.l}</td>
                          <td>{p.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
export function Fixtures({ l, me, who, openGame }) {
  const { t, language } = useLanguage();
  const [mine, filter] = useState(false);
  const rounds = new Map();
  for (const g of l.games) {
    if (mine && ![g.white, g.black].includes(me)) continue;
    if (!rounds.has(g.round)) rounds.set(g.round, []);
    rounds.get(g.round).push(g);
  }
  const stages = new Map(l.playoffs?.map((s) => [s.round, s]));
  const roundRobin =
    !l.duel && (!l.format || ["single", "return"].includes(l.format));
  const list = Array.from(rounds);
  if (!roundRobin) list.reverse();
  return (
    <>
      {!l.duel && me && (
        <div className="choices filter">
          <button aria-pressed={!mine} onClick={() => filter(false)}>
            {t("All games")}
          </button>
          <button aria-pressed={mine} onClick={() => filter(true)}>
            {t("My games")}
          </button>
        </div>
      )}
      {!list.length && <p>{t("No games yet.")}</p>}
      <div className="schedule">
        {list.map(([round, games]) => {
          const stage = stages.get(round);
          const single = l.duel || l.format === "arena";
          const bye = l.byes?.find((b) => b.round === round)?.id;
          const absentees =
            roundRobin && !mine
              ? l.players.filter(
                  (p) =>
                    !games.some((g) => g.white === p.id || g.black === p.id),
                )
              : [];
          return (
            <section className="card" key={round}>
              <div className="row cardHead">
                <h3>
                  {stage
                    ? stageLabel(t, stage.remaining)
                    : t(single ? "Game {n}" : "Round {n}", { n: round })}
                </h3>
                <span className="muted">
                  {single
                    ? t(games[0].reason || "In progress")
                    : roundRobin
                      ? roundDate(l, round, language)
                      : t("{n} of {total} played", {
                          n: games.filter((g) => g.result).length,
                          total: games.length,
                        })}
                </span>
              </div>
              {games.map((g) => {
                const turn = !g.result && g[onMove(g)] === me;
                return (
                  <button
                    className={"fixture " + (turn ? "myturn" : "")}
                    key={g.id}
                    onClick={() => openGame(g)}
                  >
                    <span>
                      <i className="stone" />
                      {who(g.white).name}
                      {g.white === me ? " " + t("(you)") : ""}
                    </span>
                    <strong>
                      {g.group != null && (
                        <small>{String.fromCharCode(65 + g.group)} · </small>
                      )}
                      {g.result ||
                        (g.ready
                          ? t("Ready")
                          : g.clock || g.moves.length
                            ? turn
                              ? t("Move")
                              : t("Live")
                            : g.replayOf
                              ? t("Replay")
                              : t("vs"))}
                    </strong>
                    <span>
                      <i className="stone black" />
                      {who(g.black).name}
                      {g.black === me ? " " + t("(you)") : ""}
                    </span>
                    <ChevronRight />
                  </button>
                );
              })}
              {absentees.map((p) => (
                <p key={p.id} className="foot">
                  {t("Bye")} · {p.name}
                </p>
              ))}
              {bye && (
                <p className="foot">
                  {t("Bye · {name} gets a win’s points", {
                    name: who(bye).name,
                  })}
                </p>
              )}
              {stage?.automatic.length > 0 && (
                <p className="foot">
                  {t("Byes")} ·{" "}
                  {stage.automatic.map((id) => who(id).name).join(", ")}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
