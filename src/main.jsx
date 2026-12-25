import { LanguagePicker, LanguageProvider, useLanguage } from "./Language";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { refreshInterval } from "./live";
import { generateKey, remember, saved, send } from "./online.js";
import {
  CalendarDays,
  Network,
  ChevronDown,
  FileDown,
  History,
  House,
  Copy,
  Crown,
  ChartNoAxesColumn,
  Swords,
  Users,
  X,
  Trophy,
  KeyRound,
  Check,
  Hourglass,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Avatar } from "./art";
import { AppearanceProvider } from "./Appearance";
import { menuHighlight } from "./menuHighlight";
import { SettingsButton, Settings } from "./Settings";
import { PlayerIdentity } from "./PlayerIdentity";
import { Play } from "./play";
import { demoLeague, standings, updateGame, weekend } from "./league";
import {
  Setup,
  Arena,
  EventInfo,
  DuelHistory,
  Bracket,
  eventSummary,
  useTime,
  calibrate,
} from "./Tournament";
import { isDone, swissMax } from "./competition";
import { Brand, Landing, GameChoices, MyGames } from "./Landing";
import { awardsReady, finalStandings } from "./awardRules";
import { Awards, useAwardsPage } from "./Awards";
import { Cup } from "./Cup";
import { ResultsPdf } from "./ResultsPdf";
import { MatchMap } from "./MatchMap";
import { useMatchEffects } from "./MatchEffects";
import { useSounds } from "./sound";
import "./style.css";
import "./home.css";
import "./map.css";
import "./languages.css";
import "./awards.css";
import "./guides.css";
import "./appearance.css";
import "./motion.css";

const prefix = "wc2:";
const get = (key) => JSON.parse(localStorage.getItem(prefix + key) || "null");
const put = (key, val) =>
  localStorage.setItem(prefix + key, JSON.stringify(val));
const hash = new URLSearchParams(location.hash.slice(1));
const inviteCode = (hash.get("duel") || hash.get("join"))?.trim().toUpperCase();
const recovery = hash.get("seat")?.split(".");
// Keep the room URL free of invite codes and private keys. Each tab can
// resume its own board on refresh, but a fresh visit starts at home.
const roomKey = prefix + "room";
const initialCode =
  recovery?.[0] ||
  inviteCode ||
  (hash.has("room") && sessionStorage.getItem(roomKey));
const demo = () => get("demo") || demoLeague();
const home = location.origin + location.pathname;
if (recovery || inviteCode || (hash.has("room") && !saved()[initialCode]))
  history.replaceState(null, "", location.pathname);
const publicPages = new Map([
  ["", "home"],
  ["#about", "about"],
  ["#privacy", "privacy"],
  ["#learn", "learn"],
  ["#learn/openings", "learn/openings"],
  ["#learn/formats", "learn/formats"],
  ["#learn/timing", "learn/timing"],
  ["#guide", "guide"],
]);
const publicPage = () => publicPages.get(location.hash) || "home";
const nav = [
  ["Play", Swords],
  ["Match map", Network],
  ["Standings", ChartNoAxesColumn],
];

const duelNav = [
  ["Play", Swords],
  ["Standings", ChartNoAxesColumn],
  ["History", History],
];

function Modal({ title, close, children }) {
  const { t } = useLanguage();
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      className={
        title === "Settings"
          ? "settingsDialog"
          : ["Create tournament", "1 vs 1 duel"].includes(title)
            ? "setupDialog"
            : ""
      }
      aria-label={t(title)}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="row">
          <h2>{t(title)}</h2>
          {title.startsWith("Join ") && <LanguagePicker />}
          <button className="icon" aria-label={t("Close")} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function InviteExpiry({ until }) {
  const { t } = useLanguage();
  const remaining = Math.max(0, Math.ceil((until - useTime(true, 500)) / 1000));
  const pad = (value) => String(value).padStart(2, "0");
  const time = pad(Math.floor(remaining / 60)) + ":" + pad(remaining % 60);
  return (
    <div className="inviteExpiry" role="timer">
      <Hourglass />
      {t("Invite expires in {time} if nobody joins.", { time })}
    </div>
  );
}

function App() {
  const { t } = useLanguage();
  const [landing, setLanding] = useState(() =>
    hash.has("practice") && !inviteCode && !recovery ? null : publicPage(),
  );
  const [league, setLeague] = useState(demo),
    [me, setMe] = useState(null);
  const [mapFilter, setMapFilter] = useState({});
  const [page, setPage] = useState("Play"),
    [match, setMatch] = useState(null);
  const [modal, setModal] = useState(
    inviteCode && !saved()[inviteCode]
      ? hash.has("duel")
        ? "Join duel"
        : "Join league"
      : "",
  );
  const sounds = useSounds(!landing || !!modal);
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(false);
  const active = useRef(null),
    timer = useRef(),
    pending = useRef(false);
  const duel = league.duel;
  const isDemo = league.code === "demo";
  const arena = league.format === "arena";
  const ownOpen = league.games.filter(
    (g) => !g.result && [g.white, g.black].includes(me),
  );
  const suggested =
    ownOpen.find((g) => g.clock) ||
    ownOpen.find((g) => g.ready?.id === me) ||
    ownOpen.find((g) => g.ready) ||
    ownOpen.find(
      (g) =>
        g.moves.length > 0 && g[g.moves.length % 2 ? "black" : "white"] === me,
    ) ||
    ownOpen[0];
  const game =
    league.games.find((g) => g.id === match) ||
    (duel ? league.games.at(-1) : suggested) ||
    league.games.find(
      (g) => !g.result && (isDemo || [g.white, g.black].includes(me)),
    ) ||
    league.games[0];
  const lobby = !league.games.length && !league.start;
  const host = league.players[0].id === me;
  const link = home + (duel ? "#duel=" : "#join=") + league.code;
  function notify(s) {
    clearTimeout(timer.current);
    setNotice(s);
    timer.current = setTimeout(() => setNotice(""), 4200);
  }
  function show(s) {
    setReveal(false);
    setNotice("");
    setModal(s);
  }
  function close() {
    credentials.current = null;
    show("");
  }
  const rev = useRef(0);
  const credentials = useRef(null);
  const [reveal, setReveal] = useState(false);

  const [restoring, setRestoring] = useState(
    !!(recovery || saved()[initialCode]),
  );
  const [returnError, setReturnError] = useState("");
  function receive(res) {
    calibrate(res.offset);
    if (res.boards && res.rev > rev.current) {
      rev.current = res.rev;
      setLeague((l) => {
        const games = l.games.slice();
        for (const game of res.boards) games[game.id - 1] = game;
        return { ...l, games };
      });
    }
    if (res.league && res.rev >= rev.current) {
      rev.current = res.rev;
      setLeague(res.league);
      setMe(res.player);
    }
    setOnline(true);
  }
  async function request(message) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    const code = message.code;
    const token = message.token || saved()[code]?.token;
    try {
      const data = await send({
        ...message,
        token,
        ...(message.type === "move" ? { delta: true, rev: rev.current } : {}),
      });
      if (data.expired) return data;
      if (data.error) {
        notify(data.error);
        return;
      }
      if (code === active.current) receive(data);
      return data;
    } catch {
      if (code === active.current) setOnline(false);
      notify("Couldn’t connect. Check your connection and try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function enter(data) {
    if (pending.current) return;
    const token = data.token || credentials.current || generateKey();
    if (!data.token) credentials.current = token;
    const res = await request({ ...data, token });
    if (res?.expired) {
      forgetExpired(data.code, res.error);
      return;
    }
    if (!res) {
      setRestoring(false);
      if (data.type === "resume" && !active.current && !modal)
        setReturnError(
          "Could not restore this seat. Retry or open your personal sign-in link.",
        );
      return;
    }
    credentials.current = null;
    const { league: l } = res;
    const player = l.players.find((p) => p.id === res.player);
    if (player.avatar && data.type !== "resume") put("avatar", player.avatar);
    remember(l.code, {
      token,
      name: l.name,
      duel: !!l.duel,
      opponents: l.duel ? l.players.map((p) => p.name) : undefined,
      player: player.name,
      avatar: player.avatar,
    });
    sessionStorage.setItem(roomKey, l.code);
    active.current = l.code;
    rev.current = 0;
    receive(res);
    setReturnError("");
    setRestoring(false);
    setMapFilter({});
    setMatch(null);
    setPage(!l.duel && isDone(l) ? "Standings" : "Play");
    close();
    setLanding(null);
    history.replaceState(null, "", location.pathname + "#room");
    window.scrollTo(0, 0);
  }
  function leaveRoom(practice = false) {
    if (pending.current) return;
    if (practice && sounds.enabled) sounds.unlock();
    active.current = null;
    sessionStorage.removeItem(roomKey);
    setMe(null);
    setLeague(demo());
    setLanding(practice ? null : "home");
    setPage("Play");
    setMapFilter({});
    setMatch(null);
    setReturnError("");
    setRestoring(false);
    close();
    history.replaceState(
      null,
      "",
      location.pathname + (practice ? "#practice" : ""),
    );
    window.scrollTo(0, 0);
  }
  function forgetExpired(code, error) {
    remember(code, null);
    if (active.current === code || !active.current) leaveRoom();
    else close();
    notify(error);
  }
  function resume(code) {
    if (saved()[code])
      enter({ type: "resume", code, token: saved()[code].token });
  }
  function initial() {
    if (recovery)
      enter({ type: "resume", code: recovery[0], token: recovery[1] });
    else if (initialCode && saved()[initialCode]) resume(initialCode);
  }
  useEffect(() => {
    initial();
  }, []);
  useEffect(() => {
    document.title =
      landing === "about" || landing === "privacy"
        ? t("About Weekend Chess")
        : "Weekend Chess · " +
          (landing?.startsWith("learn")
            ? t("Learn chess")
            : landing === "guide"
              ? t("Site guide")
              : t("Play chess with friends"));
  }, [landing, t]);
  useEffect(() => {
    const navigate = () => {
      // Only public pages can switch in place. Room links must go through
      // the startup logic that consumes and clears invitation or seat keys.
      if (!landing || !publicPages.has(location.hash)) {
        location.reload();
        return;
      }
      close();
      setLanding(publicPage());
      window.scrollTo(0, 0);
      document.querySelector(".landing main")?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [landing]);
  const timed =
    ownOpen.some((g) => g.clock || g.ready) ||
    (arena && league.queue?.some((q) => q.id === me));
  const pollMs = refreshInterval(
    game,
    me,
    page === "Play" && (!league.control || game?.clock),
    timed,
  );
  useEffect(() => {
    const code = league.code;
    if (code === "demo") return;
    let stopped = false,
      polling = false,
      timer,
      failures = 0;
    function schedule(delay) {
      clearTimeout(timer);
      if (!stopped && !document.hidden) timer = setTimeout(poll, delay);
    }
    async function poll() {
      if (stopped || polling || document.hidden) return;
      if (pending.current) return schedule(90);
      polling = true;
      const start = performance.now();
      try {
        const result = await send({
          type: "resume",
          code,
          token: saved()[code]?.token,
          delta: true,
          rev: rev.current,
        });
        if (stopped || active.current !== code) return;
        if (result.expired) {
          if (!pending.current) forgetExpired(code, result.error);
          return;
        }
        if (result.error) {
          failures++;
          setOnline(false);
          return;
        }
        failures = 0;
        receive(result);
      } catch {
        failures++;
        if (!stopped && !pending.current) setOnline(false);
      } finally {
        polling = false;
        // Keep one request in flight and account for its travel time.
        const elapsed = performance.now() - start;
        schedule(
          failures
            ? Math.min(5000, 500 * 2 ** Math.min(4, failures - 1))
            : Math.max(50, pollMs - elapsed),
        );
      }
    }
    schedule(pollMs);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [league.code, pollMs]);
  useEffect(() => {
    if (game && match === null) setMatch(game.id);
  }, [game, match]);
  useEffect(() => {
    if (duel && league.games.length) {
      setMatch(league.games.at(-1).id);
      setPage("Play");
      setModal((m) => (m === "Invite players" ? "" : m));
      const seat = saved()[league.code];
      if (seat && (seat.name !== league.name || !seat.opponents))
        remember(league.code, {
          ...seat,
          name: league.name,
          duel: true,
          opponents: league.players.map((p) => p.name),
        });
    }
  }, [duel, league.code, league.games.length]);
  const activeClock = ownOpen.find((g) => g.clock && !league.control?.daily);
  useEffect(() => {
    if (activeClock) {
      setMatch(activeClock.id);
      setPage("Play");
      setModal((m) => (m === "Invite players" ? "" : m));
    }
  }, [activeClock?.id, league.code]);
  async function act(action) {
    const data = {
      ...action,
      game: game.id,
      ply: game.moves.length,
      code: league.code,
    };
    if (isDemo) {
      const l = structuredClone(league),
        g = l.games.find((g) => g.id === game.id);
      try {
        if (action.type === "reset")
          Object.assign(g, {
            moves: [],
            result: null,
            offer: null,
            reason: null,
            startedAt: null,
            endedAt: null,
          });
        else if (action.type === "demoDraw")
          Object.assign(g, { result: "½–½", reason: "Draw by agreement" });
        else updateGame(g, g.moves.length % 2 ? g.black : g.white, data);
        if (action.type !== "reset") {
          const now = Date.now();
          l.startedAt ??= now;
          if (action.type === "move") g.startedAt ??= now;
          if (g.result) g.endedAt = now;
        }
        put("demo", l);
        setLeague(l);
      } catch (e) {
        notify(e.message);
      }
    } else await request(data);
  }
  async function copy(value, success = "Invite link copied.") {
    try {
      await navigator.clipboard.writeText(value);
      notify(success);
    } catch {
      if (value === link && !modal) show("Invite players");
      if (value === personal) setReveal(true);
      notify("Select and copy the link above.");
    }
  }
  const early = league.players.length < league.capacity;
  const canInvite = lobby && host && early;
  useEffect(() => {
    if (!canInvite) setModal((m) => (m === "Invite players" ? "" : m));
  }, [canInvite]);
  const minimumPlayers =
    league.format === "groups" ? 8 : league.format === "swiss" ? 4 : 2;
  const canStart = league.players.length >= minimumPlayers;
  const roster = early
    ? {
        ...league,
        capacity: league.players.length,
        rounds: Math.min(league.rounds || 0, swissMax(league.players.length)),
      }
    : league;
  const [expected, setExpected] = useState(0);
  function form(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    if (modal === "Start league")
      request({
        type: "start",
        code: league.code,
        ...fields,
        early,
        expected,
      }).then((r) => {
        if (r) close();
      });
    else if (modal === "Create tournament")
      enter({ type: "create", ...fields });
    else if (modal === "1 vs 1 duel")
      enter({ type: "create", mode: "duel", ...fields });
    else {
      const code = fields.code
        .split(/#(?:join|duel)=/)
        .pop()
        .trim()
        .toUpperCase();
      if (saved()[code]) resume(code);
      else enter({ ...fields, code, type: "join" });
    }
  }
  const who = (id) => league.players.find((p) => p.id === id);
  const avatar = (id) => (
    <Avatar
      id={who(id)?.avatar}
      index={league.players.findIndex((p) => p.id === id)}
    />
  );
  const awards = awardsReady(league);
  const scores = useMemo(() => standings(league), [league]);
  const ranked = awards ? finalStandings(league, scores) : scores;
  const completed = league.games.filter((g) => g.result && !g.void).length;
  const done = isDone(league);
  const champions = ranked.filter((p) => p.rank === 1);
  const result = useMatchEffects({
    league: landing ? null : league,
    board: page === "Play" ? game?.id : null,
    me,
    sounds,
    champion:
      awards &&
      !isDemo &&
      champions.some((p) => p.id === me) &&
      (champions.length > 1 ? "Joint champions" : "League champion"),
  });
  useAwardsPage(
    !landing && awards ? league.code : null,
    Boolean(result || modal),
    setPage,
  );
  const roomTitle = duel
    ? lobby
      ? t("1 vs 1 duel")
      : league.players.map((p) => p.name).join(" " + t("vs") + " ")
    : league.name;
  const personal = isDemo
    ? ""
    : home + "#seat=" + league.code + "." + saved()[league.code]?.token;
  function rematch(type) {
    request({ type, code: league.code, game: league.games.at(-1).id });
  }
  function openGame(g) {
    setMatch(g.id);
    setPage("Play");
    window.scrollTo(0, 0);
  }
  if (restoring)
    return <div className="loading">{t("Opening your game…")}</div>;
  function table(short = false) {
    if ((!awards || short) && (league.playoffs || (league.groups && !short)))
      return <Bracket l={league} who={who} openGame={openGame} short={short} />;
    if (league.groups && short)
      return (
        <section className="card">
          <div className="row cardHead">
            <h3>
              <Trophy />
              {t("Group stage")}
            </h3>
            <button className="link" onClick={() => setPage("Standings")}>
              {t("All groups")}
            </button>
          </div>
          <p className="foot">
            {t("{n} groups · {m} playoff seats", {
              n: league.groups.length,
              m: league.spots,
            })}
          </p>
        </section>
      );
    if (duel)
      return (
        <section className="card ranks duelScore">
          <div className="row cardHead">
            <h3>
              <Swords />
              {t("Head to head")}
            </h3>
            <button className="link" onClick={() => setPage("History")}>
              {t("History")}
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th></th>
                <th>{t("Player")}</th>
                <th>{t("W")}</th>
                <th>{t("D")}</th>
                <th>{t("L")}</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((p) => (
                <tr key={p.id} className={p.id === me ? "mine" : ""}>
                  <td>{avatar(p.id)}</td>
                  <td>
                    <b>
                      {p.name}
                      {p.id === me ? " " + t("(you)") : ""}
                    </b>
                  </td>
                  <td>{p.w}</td>
                  <td>{p.d}</td>
                  <td>{p.l}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="foot">
            {t("Duel results are separate from league standings.")}
          </p>
        </section>
      );
    return (
      <section
        className={
          "card ranks " + (short ? "compact" : awards ? "finalScores" : "")
        }
      >
        <div className="cardHead row">
          <h3>
            <Trophy />{" "}
            {short
              ? t("Standings")
              : awards
                ? t("Final standings")
                : t("League standings")}
          </h3>
          {short ? (
            <button className="link" onClick={() => setPage("Standings")}>
              {t("View all")}
            </button>
          ) : awards ? (
            <button className="primary" onClick={() => show("Results PDF")}>
              <FileDown />
              {t("Results PDF")}
            </button>
          ) : (
            <span className="muted">
              {t("{n} of {total} played", {
                n: completed,
                total: league.games.length,
              })}
            </span>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>{t("Player")}</th>
              {!short && <th>{t("Played")}</th>}
              <th>{t("W")}</th>
              <th>{t("D")}</th>
              <th>{t("L")}</th>
              {!short && league.format === "swiss" && (
                <th title={t("Buchholz")}>{t("BH")}</th>
              )}
              <th>{t("Pts")}</th>
            </tr>
          </thead>
          <tbody>
            {ranked.slice(0, short ? 4 : ranked.length).map((p, i) => (
              <tr key={p.id} className={p.id === me ? "mine" : ""}>
                <td>
                  {awards && !short ? (
                    <span
                      className="awardRank"
                      dir="ltr"
                      style={{
                        "--row-delay": Math.min(i, 12) * 0.055 + 1.65 + "s",
                      }}
                    >
                      {p.rank}
                      <Cup rank={p.rank} />
                    </span>
                  ) : (
                    p.rank
                  )}
                </td>
                <td>
                  <div className="line">
                    {avatar(p.id)}
                    <b>
                      {p.name}
                      {p.id === me ? " " + t("(you)") : ""}
                    </b>
                  </div>
                </td>
                {!short && <td>{p.w + p.d + p.l}</td>}
                <td>{p.w}</td>
                <td>{p.d}</td>
                <td>{p.l}</td>
                {!short && league.format === "swiss" && <td>{p.buchholz}</td>}
                <td>{p.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!short && league.champion ? (
          <p className="foot">
            {t("Players eliminated in the same knockout round share a place.")}
          </p>
        ) : (
          !short && (
            <p className="foot">
              {league.scoring === "chess"
                ? t("Win 1 · Draw ½ · Loss 0.")
                : t("Win 3 · Draw 1 · Loss 0.")}{" "}
              {league.format === "swiss" &&
                t(
                  "A bye earns a win’s points. The first tiebreak is Buchholz (BH), the sum of opponents’ points.",
                )}{" "}
              {t(
                "Ties then go to the most wins, followed by points in games between the tied players. If still tied, players share the rank.",
              )}
            </p>
          )
        )}
      </section>
    );
  }
  return (
    <>
      {landing ? (
        <Landing page={landing} show={show} practice={() => leaveRoom(true)}>
          {returnError && (
            <div role="alert" className="homeWrap">
              <p className="message">
                {t(returnError)}{" "}
                {initialCode && (
                  <button className="link" onClick={initial}>
                    {t("Retry")}
                  </button>
                )}{" "}
                <button className="link" onClick={() => setReturnError("")}>
                  {t("Close")}
                </button>
              </p>
            </div>
          )}
        </Landing>
      ) : (
        <>
          <header className={lobby ? "waitingHeader" : ""}>
            <div className="wrap row">
              <button
                className="brand"
                aria-label={t("Weekend Chess home")}
                disabled={busy}
                onClick={() => leaveRoom()}
              >
                <Brand />
              </button>
              {!lobby && (
                <nav {...menuHighlight} aria-label={t("Game")}>
                  {(duel ? duelNav : nav).map(([title, Icon]) => (
                    <button
                      key={title}
                      className={page === title ? "active" : ""}
                      aria-current={page === title ? "page" : undefined}
                      onClick={() => setPage(title)}
                    >
                      <Icon />
                      {t(duel && title === "Standings" ? "Score" : title)}
                    </button>
                  ))}
                </nav>
              )}
              <div className="roomLinks line">
                <SettingsButton show={show} />
                <LanguagePicker />
                <button
                  className="homeAction"
                  aria-label={t("Home")}
                  onClick={() => leaveRoom()}
                  disabled={busy}
                >
                  <House />
                  <span>{t("Home")}</span>
                </button>
                <button
                  className="outline"
                  aria-label={t("My games")}
                  title={t("My games")}
                  onClick={() => show("My games")}
                >
                  <History />
                  <span>{t("My games")}</span>
                </button>
              </div>
            </div>
          </header>
          <main className={"wrap" + (lobby ? " waiting" : "")}>
            <div className="title row">
              <div className="line">
                <button
                  className="leagueTitle"
                  title={t("My games")}
                  onClick={() => show("My games")}
                >
                  <h1>{roomTitle}</h1>
                  <ChevronDown />
                </button>
                {isDemo ? (
                  <span className="tag">{t("Practice")}</span>
                ) : (
                  <span className={"tag " + (online ? "live" : "")}>
                    {online ? t("Online") : t("Offline")}
                  </span>
                )}
                <button
                  className="gameSound"
                  aria-label={t("Game sounds")}
                  aria-pressed={sounds.enabled}
                  title={sounds.enabled ? t("Mute sounds") : t("Enable sounds")}
                  onClick={sounds.toggle}
                >
                  {sounds.enabled ? <Volume2 /> : <VolumeX />}
                </button>
              </div>
              <div className="line meta">
                {!isDemo && (
                  <button className="link seat" onClick={() => show("My seat")}>
                    <KeyRound />
                    {t("My seat")}
                  </button>
                )}
                {game && page === "Play" && (
                  <>
                    <CalendarDays />
                    {t(
                      duel || arena
                        ? "Game {n} of {total}"
                        : "Round {n} of {total}",
                      {
                        n: game.round,
                        total: league.rounds || league.games.at(-1).round,
                      },
                    )}
                    <i />
                  </>
                )}
                <Users />
                {t("{n} players", {
                  n:
                    league.players.length +
                    (lobby ? "/" + league.capacity : ""),
                })}
              </div>
            </div>
            {!isDemo && <EventInfo league={league} />}
            {arena && !lobby && (
              <Arena
                l={league}
                me={me}
                request={request}
                busy={busy || !online}
                playing={!!ownOpen.length}
              />
            )}
            {!isDemo && !online && (
              <p>
                {t("Reconnecting…")}{" "}
                <button
                  className="link"
                  onClick={() => request({ type: "resume", code: league.code })}
                >
                  {t("Retry")}
                </button>
              </p>
            )}
            {duel && done && (
              <section className="victory duelEnd">
                <div className="line">
                  <Swords />
                  <div>
                    <strong>
                      {t("Game {n}", { n: league.games.length })} ·{" "}
                      {t(league.games.at(-1).reason)}
                    </strong>
                    <h2>
                      {league.games.at(-1).result === "½–½"
                        ? t("Draw")
                        : t("{name} wins", {
                            name: who(
                              league.games.at(-1)[
                                league.games.at(-1).result === "1–0"
                                  ? "white"
                                  : "black"
                              ],
                            ).name,
                          })}
                    </h2>
                  </div>
                </div>
                <div className="line rematch">
                  {!league.rematch ? (
                    <button
                      className="outline"
                      disabled={busy || !online}
                      onClick={() => rematch("rematch")}
                    >
                      {t("Request rematch")}
                    </button>
                  ) : league.rematch === me ? (
                    <>
                      {t("Rematch requested")}
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => rematch("cancelRematch")}
                      >
                        {t("Cancel")}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => rematch("acceptRematch")}
                      >
                        {t("Accept rematch")}
                      </button>
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => rematch("declineRematch")}
                      >
                        {t("Decline")}
                      </button>
                    </>
                  )}
                </div>
              </section>
            )}
            {awards && page !== "Standings" && !result && (
              <section className="victory">
                <div className="line">
                  <Trophy />
                  <div>
                    <strong>
                      {champions.length > 1
                        ? t("Joint champions")
                        : t("League champion")}
                    </strong>
                    <h2>{champions.map((p) => p.name).join(" & ")}</h2>
                  </div>
                </div>
                <b>
                  {!league.champion &&
                    ranked[0].points + " " + t("Pts") + " · "}
                  {t("{n} games played", { n: completed })}
                </b>
                <button
                  className="outline"
                  onClick={() => {
                    setPage("Standings");
                    window.scrollTo(0, 0);
                  }}
                >
                  <Trophy />
                  {t("View awards")}
                </button>
              </section>
            )}
            {league.byes?.some(
              (b) => b.round === league.games.at(-1)?.round && b.id === me,
            ) &&
              !done && (
                <p className="message">
                  {t("You have a bye this round and receive a win’s points.")}
                </p>
              )}
            {!lobby &&
              !isDemo &&
              page === "Play" &&
              suggested &&
              (game.result ||
                ![game.white, game.black].includes(me) ||
                (game.id !== suggested.id &&
                  (suggested.ready || suggested.clock))) && (
                <div className="jump">
                  <button
                    className="primary"
                    onClick={() => openGame(suggested)}
                  >
                    <Swords />
                    {t("Play against {name}", {
                      name: who(
                        suggested.white === me
                          ? suggested.black
                          : suggested.white,
                      ).name,
                    })}
                  </button>
                </div>
              )}
            {lobby ? (
              <section className="card lobby">
                <div className="lobbyTop">
                  <div className="line">
                    {canInvite ? <UserPlus /> : <Hourglass />}
                    <h2 aria-live="polite">
                      {duel
                        ? t("Waiting for your opponent")
                        : !host
                          ? t("Waiting for the host")
                          : early
                            ? t("Waiting for players")
                            : t("Everyone’s here")}
                    </h2>
                  </div>
                  <p>
                    {duel
                      ? t(
                          "Send the invite to a friend. The board opens here when they join.",
                        )
                      : !host
                        ? t(
                            "You’re in. The tournament will open here when the host starts it.",
                          )
                        : early
                          ? t(
                              "Share this link with your group. Anyone with the link can take an open seat.",
                            )
                          : t(
                              "All seats are filled. Start the tournament when you’re ready.",
                            )}
                  </p>
                  {canInvite && league.expiresAt && (
                    <InviteExpiry until={league.expiresAt} />
                  )}
                  {canInvite && (
                    <div className="joinCode">
                      <div>
                        <small>{t("Invite code")}</small>
                        <code>{league.code}</code>
                      </div>
                      <button className="primary" onClick={() => copy(link)}>
                        <Copy />
                        {t("Copy invite link")}
                      </button>
                    </div>
                  )}
                </div>
                <div className="lobbyBody">
                  <div className="row">
                    <h3>{t("Players")}</h3>
                    <span className="muted">
                      {t("{n} of {total} joined", {
                        n: league.players.length,
                        total: league.capacity,
                      })}
                    </span>
                  </div>
                  <div className="roster">
                    {league.players.map((p, i) => (
                      <div className="line member" key={p.id}>
                        {avatar(p.id)}
                        {p.name}
                        {p.id === me ? " " + t("(you)") : ""}
                        {!i && <Crown />}
                        <Check className="ready" />
                      </div>
                    ))}
                    {early && (
                      <div className="line member vacant">
                        <UserPlus />
                        {league.capacity - league.players.length === 1
                          ? t("Open seat")
                          : t("Open seats · {n}", {
                              n: league.capacity - league.players.length,
                            })}
                      </div>
                    )}
                  </div>
                  {duel ? (
                    <p>
                      {t(
                        "You play {color}. White moves first. Colors swap after each accepted rematch.",
                        { color: t(league.hostColor) },
                      )}
                    </p>
                  ) : (
                    <p>{eventSummary(t, league)}</p>
                  )}
                  {host && !duel && (
                    <div className="line buttons">
                      <button
                        className="primary"
                        disabled={!canStart || busy || !online}
                        onClick={() => {
                          setExpected(league.players.length);
                          show("Start league");
                        }}
                      >
                        {!canStart
                          ? t("Need {n} players to start", {
                              n: minimumPlayers,
                            })
                          : early
                            ? t("Start with {n}", { n: league.players.length })
                            : t("Start league")}
                      </button>
                    </div>
                  )}
                  <button
                    className="link recovery"
                    onClick={() => show("My seat")}
                  >
                    <KeyRound />
                    {t("Save my private sign-in link")}
                  </button>
                </div>
              </section>
            ) : page === "Play" && !game ? (
              <section className="card lobbyBody">
                <h2>{done ? t("Arena finished") : t("Arena open")}</h2>
                <p>
                  {done
                    ? t("There were no completed matches.")
                    : t(
                        "Click Find opponent to enter the queue. You can play again after every result.",
                      )}
                </p>
              </section>
            ) : page === "Play" ? (
              <>
                <Play
                  key={league.code + ":" + game.id}
                  {...{
                    league,
                    game,
                    me,
                    avatar,
                    who,
                    isDemo,
                    act,
                    show,
                    result,
                  }}
                  blocked={busy || (!isDemo && !online)}
                  standings={table(true)}
                  duel={duel}
                  next={() => {
                    if (!duel)
                      setMapFilter((filter) => ({ ...filter, status: "all" }));
                    setPage(duel ? "History" : "Match map");
                  }}
                />
                {host &&
                  !duel &&
                  !arena &&
                  !game.clock &&
                  !game.moves.length &&
                  !game.result && (
                    <button
                      className="link recovery"
                      onClick={() => show("Record a forfeit")}
                    >
                      {t("Host · Record a no-show")}
                    </button>
                  )}
              </>
            ) : page === "Match map" ? (
              <MatchMap
                {...{ league, ranked, me, avatar, who, openGame, isDemo }}
                filter={mapFilter}
                setFilter={setMapFilter}
              />
            ) : page === "Standings" ? (
              <>
                {awards && (
                  <Awards
                    key={league.code}
                    ranked={ranked}
                    me={me}
                    newSeason={() => show("Create tournament")}
                  />
                )}
                {table()}
                {awards && league.playoffs && (
                  <Bracket l={league} who={who} openGame={openGame} />
                )}
              </>
            ) : (
              <DuelHistory
                key={league.code}
                l={league}
                me={me}
                who={who}
                openGame={openGame}
              />
            )}
            {isDemo && (
              <div className="demoFoot">
                {t("Practice game · Play both sides here.")}{" "}
                {
                  <button
                    className="link"
                    onClick={() => show("Create tournament")}
                  >
                    {t("Start a tournament with friends")}
                  </button>
                }
              </div>
            )}
          </main>
        </>
      )}
      {notice && !modal && (
        <div role="status" className="toast">
          {t(notice)}
        </div>
      )}
      {modal && (
        <Modal key={modal} title={modal} close={close}>
          {modal === "Settings" ? (
            <Settings sounds={sounds} />
          ) : modal === "Results PDF" && awards ? (
            <ResultsPdf league={league} ranked={ranked} />
          ) : modal === "Create game" ? (
            <GameChoices show={show} practice={() => leaveRoom(true)} />
          ) : modal === "Record a forfeit" ? (
            <>
              <p>
                {t(
                  "Choose the absent player. Their opponent receives a win. This is final.",
                )}
              </p>
              {["white", "black"].map((side) => (
                <button
                  key={side}
                  className="switch"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        t("Record a forfeit loss for {name}?", {
                          name: who(game[side]).name,
                        }),
                      )
                    ) {
                      act({ type: "forfeit", absent: side });
                      close();
                    }
                  }}
                >
                  {t("{name} absent", { name: who(game[side]).name })}
                </button>
              ))}
            </>
          ) : modal === "My seat" ? (
            <>
              <h3>
                {avatar(me)} {who(me)?.name} · {roomTitle}
              </h3>
              <p>
                {t(
                  "This browser remembers you. Save your personal link to play from another device. Anyone with this link can play as you. Keep it private.",
                )}
              </p>
              <label>
                {t("Private sign-in link")}
                <input
                  type={reveal ? "text" : "password"}
                  readOnly
                  dir="ltr"
                  value={personal}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button className="link" onClick={() => setReveal(!reveal)}>
                {reveal ? t("Hide private link") : t("Show private link")}
              </button>
              <button
                className="primary"
                onClick={() =>
                  copy(personal, "Private link copied. Keep it safe.")
                }
              >
                <KeyRound />
                {t("Copy private link")}
              </button>
              <button
                className="switch"
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Have you saved your private link? You will need it to get back into this game.",
                      ),
                    )
                  ) {
                    remember(league.code, null);
                    leaveRoom();
                  }
                }}
              >
                {t("Sign out of this game")}
              </button>
            </>
          ) : modal === "My games" ? (
            <MyGames seats={saved()} {...{ resume, busy, show }} />
          ) : modal === "Invite players" && canInvite ? (
            <>
              <p>
                {t(
                  "Anyone with this link can take an open seat. Send it only to your friends.",
                )}
              </p>
              <label>
                {duel ? t("Duel code") : t("League code")}
                <input
                  readOnly
                  dir="ltr"
                  value={league.code}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <label>
                {t("Invite link")}
                <input
                  readOnly
                  dir="ltr"
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button className="primary" onClick={() => copy(link)}>
                <Copy />
                {t("Copy invite link")}
              </button>
            </>
          ) : ["Resign game", "Reset board", "Agree to draw"].includes(
              modal,
            ) ? (
            <>
              <p>
                {modal === "Reset board"
                  ? t(
                      "Clear this demo match and return to the starting position?",
                    )
                  : modal === "Agree to draw"
                    ? t(
                        "End this practice match with one point for each player?",
                      )
                    : duel
                      ? t("Resign this duel? Your opponent wins this game.")
                      : t(
                          "Resign and give your opponent the win? This cannot be undone.",
                        )}
              </p>
              <button
                className="primary"
                onClick={() => {
                  act({
                    type:
                      modal === "Resign game"
                        ? "resign"
                        : modal === "Reset board"
                          ? "reset"
                          : "demoDraw",
                  });
                  close();
                }}
              >
                {t(modal)}
              </button>
            </>
          ) : (
            <form onSubmit={form}>
              {modal === "Start league" ? (
                <>
                  {early && (
                    <p className="summary">
                      {t(
                        "Start with {n} players and close the remaining seats?",
                        { n: league.players.length },
                      )}
                    </p>
                  )}
                  <p>
                    {eventSummary(t, roster)}{" "}
                    {arena
                      ? t("The arena timer starts immediately.")
                      : t("The roster locks when you start.")}
                  </p>
                  {expected !== league.players.length && (
                    <p className="message">
                      {t(
                        "A player just joined. Reopen this dialog to confirm the new roster.",
                      )}
                    </p>
                  )}
                  {arena ? (
                    <input type="hidden" name="start" value={weekend()} />
                  ) : (
                    <label>
                      {t("Suggested start date")}
                      <input
                        type="date"
                        name="start"
                        required
                        defaultValue={weekend()}
                      />
                    </label>
                  )}
                </>
              ) : (
                <>
                  {modal === "1 vs 1 duel" || modal === "Create tournament" ? (
                    <Setup duel={modal === "1 vs 1 duel"} />
                  ) : (
                    <label>
                      {t("Invite link or code")}
                      <input
                        name="code"
                        dir="ltr"
                        required
                        placeholder={t("16-character code")}
                        defaultValue={
                          modal === "Join game" ? "" : inviteCode || ""
                        }
                      />
                    </label>
                  )}
                  <PlayerIdentity previous={get("avatar")} />
                </>
              )}
              {modal !== "Start league" && (
                <p>
                  {t(
                    "Save your private link under My seat to return on another device.",
                  )}
                </p>
              )}
              <button
                className="primary"
                disabled={
                  busy ||
                  (modal === "Start league" &&
                    expected !== league.players.length)
                }
              >
                {busy
                  ? t("Connecting…")
                  : modal === "1 vs 1 duel"
                    ? t("Create duel")
                    : t(modal)}
              </button>
            </form>
          )}
          {notice && (
            <p role="status" className="message">
              {t(notice)}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <LanguageProvider>
    <AppearanceProvider>
      <App />
    </AppearanceProvider>
  </LanguageProvider>,
);
