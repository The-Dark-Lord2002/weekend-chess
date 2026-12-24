import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { generateKey, remember, saved, send } from "./online.js";
import {
  CalendarDays,
  ChevronDown,
  History,
  House,
  Copy,
  Crown,
  ChartNoAxesColumn,
  Plus,
  Swords,
  Users,
  X,
  Trophy,
  KeyRound,
  Check,
  Hourglass,
  UserPlus,
} from "lucide-react";
import { Avatar } from "./art";
import { Play } from "./play";
import { demoLeague, standings, updateGame, weekend } from "./league";
import {
  Setup,
  Arena,
  EventInfo,
  Fixtures,
  Bracket,
  eventSummary,
  calibrate,
} from "./Tournament";
import { isDone, swissMax } from "./competition";
import { Brand, Landing, GameChoices, MyGames } from "./Landing";
import "./style.css";
import "./home.css";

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
const nav = [
  ["Play", Swords],
  ["Standings", ChartNoAxesColumn],
  ["Schedule", CalendarDays],
];

function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      className={
        ["Create tournament", "1 vs 1 duel"].includes(title)
          ? "setupDialog"
          : ""
      }
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="row">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function App() {
  const [landing, setLanding] = useState(
    !hash.has("practice") || !!inviteCode || !!recovery,
  );
  const [league, setLeague] = useState(demo),
    [me, setMe] = useState(null);
  const [page, setPage] = useState("Play"),
    [match, setMatch] = useState(null);
  const [modal, setModal] = useState(
    inviteCode && !saved()[inviteCode]
      ? hash.has("duel")
        ? "Join duel"
        : "Join league"
      : "",
  );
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
    remember(l.code, {
      token,
      name: l.name,
      player: l.players.find((p) => p.id === res.player).name,
    });
    sessionStorage.setItem(roomKey, l.code);
    active.current = l.code;
    rev.current = 0;
    receive(res);
    setReturnError("");
    setRestoring(false);
    setMatch(null);
    setPage(!l.duel && isDone(l) ? "Standings" : "Play");
    close();
    setLanding(false);
    history.replaceState(null, "", location.pathname + "#room");
    window.scrollTo(0, 0);
  }
  function leaveRoom(practice = false) {
    if (pending.current) return;
    active.current = null;
    sessionStorage.removeItem(roomKey);
    setMe(null);
    setLeague(demo());
    setLanding(!practice);
    setPage("Play");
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
    const reload = () => location.reload();
    window.addEventListener("hashchange", reload);
    return () => window.removeEventListener("hashchange", reload);
  }, []);
  const timed =
    ownOpen.some((g) => g.clock || g.ready) ||
    (arena && league.queue?.some((q) => q.id === me));
  const pollMs =
    timed && league.control && !league.control.daily
      ? league.control.base <= 180000
        ? 350
        : 650
      : 1700;
  useEffect(() => {
    const code = league.code;
    if (code === "demo") return;
    let stopped = false,
      polling = false;
    async function poll() {
      if (stopped || polling || pending.current || document.hidden) return;
      polling = true;
      try {
        const result = await send({
          type: "resume",
          code,
          token: saved()[code]?.token,
          delta: true,
          rev: rev.current,
        });
        if (stopped || active.current !== code) return;
        if (result.error) {
          setOnline(false);
          return;
        }
        receive(result);
      } catch {
        if (!stopped && !pending.current) setOnline(false);
      } finally {
        polling = false;
      }
    }
    const interval = setInterval(poll, pollMs);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      stopped = true;
      clearInterval(interval);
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
      if (seat && seat.name !== league.name)
        remember(league.code, { ...seat, name: league.name });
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
          });
        else if (action.type === "demoDraw")
          Object.assign(g, { result: "½–½", reason: "Draw by agreement" });
        else updateGame(g, g.moves.length % 2 ? g.black : g.white, data);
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
    <Avatar index={league.players.findIndex((p) => p.id === id)} />
  );
  const ranked = standings(league);
  const completed = league.games.filter((g) => g.result && !g.void).length;
  const done = isDone(league);
  const champions = league.champion
    ? [who(league.champion)]
    : ranked.filter((p) => p.rank === 1);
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
  if (restoring) return <div className="loading">Opening your game…</div>;
  function table(short = false) {
    if (league.playoffs || (league.groups && !short))
      return <Bracket l={league} who={who} openGame={openGame} short={short} />;
    if (league.groups && short)
      return (
        <section className="card">
          <div className="row cardHead">
            <h3>
              <Trophy />
              Group stage
            </h3>
            <button className="link" onClick={() => setPage("Standings")}>
              All groups
            </button>
          </div>
          <p className="foot">
            {league.groups.length} groups · {league.spots} playoff seats
          </p>
        </section>
      );
    if (duel)
      return (
        <section className="card ranks duelScore">
          <div className="row cardHead">
            <h3>
              <Swords />
              Head to head
            </h3>
            <button className="link" onClick={() => setPage("Schedule")}>
              History
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th></th>
                <th>Player</th>
                <th>W</th>
                <th>D</th>
                <th>L</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((p) => (
                <tr key={p.id} className={p.id === me ? "mine" : ""}>
                  <td>{avatar(p.id)}</td>
                  <td>
                    <b>
                      {p.name}
                      {p.id === me ? " (you)" : ""}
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
            Duel results are separate from league standings.
          </p>
        </section>
      );
    return (
      <section className={"card ranks " + (short ? "compact" : "")}>
        <div className="cardHead row">
          <h3>
            <Trophy /> {short ? "Standings" : "League standings"}
          </h3>
          {short ? (
            <button className="link" onClick={() => setPage("Standings")}>
              View all
            </button>
          ) : (
            <span className="muted">
              {completed} of {league.games.length} played
            </span>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              {!short && <th>Played</th>}
              <th>W</th>
              <th>D</th>
              <th>L</th>
              {!short && league.format === "swiss" && (
                <th title="Buchholz">BH</th>
              )}
              <th>Pts</th>
            </tr>
          </thead>
          <tbody>
            {ranked.slice(0, short ? 4 : ranked.length).map((p, i) => (
              <tr key={p.id} className={p.id === me ? "mine" : ""}>
                <td>
                  {done && completed > 0 && p.rank === 1 ? (
                    <Crown className="gold" />
                  ) : (
                    p.rank
                  )}
                </td>
                <td>
                  <div className="line">
                    {avatar(p.id)}
                    <b>
                      {p.name}
                      {p.id === me ? " (you)" : ""}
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
        {!short && (
          <p className="foot">
            {league.scoring === "chess"
              ? "Win 1 · Draw ½ · Loss 0."
              : "Win 3 · Draw 1 · Loss 0."}{" "}
            {league.format === "swiss" &&
              "A bye earns a win’s points. The first tiebreak is Buchholz (BH), the sum of opponents’ points."}{" "}
            Ties then go to the most wins, followed by points in games between
            the tied players. If still tied, players share the rank.
          </p>
        )}
      </section>
    );
  }
  return (
    <>
      {landing ? (
        <Landing show={show}>
          {returnError && (
            <div role="alert" className="homeWrap">
              <p className="message">
                {returnError}{" "}
                {initialCode && (
                  <button className="link" onClick={initial}>
                    Retry
                  </button>
                )}{" "}
                <button className="link" onClick={() => setReturnError("")}>
                  Close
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
                aria-label="Weekend Chess home"
                disabled={busy}
                onClick={() => leaveRoom()}
              >
                <Brand />
              </button>
              {!lobby && (
                <nav aria-label="Game">
                  {nav.map(([title, Icon]) => (
                    <button
                      key={title}
                      className={page === title ? "active" : ""}
                      onClick={() => setPage(title)}
                    >
                      <Icon />
                      {duel
                        ? { Standings: "Score", Schedule: "History" }[title] ||
                          title
                        : title}
                    </button>
                  ))}
                </nav>
              )}
              <div className="roomLinks line">
                <button
                  className="plain"
                  aria-label="Home"
                  onClick={() => leaveRoom()}
                  disabled={busy}
                >
                  <House />
                  <span>Home</span>
                </button>
                <button className="outline" onClick={() => show("My games")}>
                  <History />
                  My games
                </button>
              </div>
            </div>
          </header>
          <main className={"wrap" + (lobby ? " waiting" : "")}>
            <div className="title row">
              <div className="line">
                <button
                  className="leagueTitle"
                  title="My games"
                  onClick={() => show("My games")}
                >
                  <h1>{league.name}</h1>
                  <ChevronDown />
                </button>
                {isDemo ? (
                  <span className="tag">Practice</span>
                ) : (
                  <span className={"tag " + (online ? "live" : "")}>
                    {online ? "Online" : "Offline"}
                  </span>
                )}
              </div>
              <div className="line meta">
                {!isDemo && (
                  <button className="link seat" onClick={() => show("My seat")}>
                    <KeyRound />
                    My seat
                  </button>
                )}
                {game && page === "Play" && (
                  <>
                    <CalendarDays />
                    {duel || arena ? "Game" : "Round"} {game.round} of{" "}
                    {league.rounds || league.games.at(-1).round}
                    <i />
                  </>
                )}
                <Users />
                {league.players.length}
                {lobby ? "/" + league.capacity : ""} players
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
                Reconnecting…{" "}
                <button
                  className="link"
                  onClick={() => request({ type: "resume", code: league.code })}
                >
                  Retry
                </button>
              </p>
            )}
            {!isDemo && !lobby && page === "Schedule" && (
              <div className="scheduleIntro">
                <h2>{duel ? "Duel history" : "Fixtures"}</h2>
                <p>
                  {completed} of {league.games.length} played · Pick any match
                  to play or watch.{" "}
                  {!duel &&
                    !arena &&
                    (!league.format ||
                      ["single", "return"].includes(league.format)) &&
                    "Dates are suggestions."}
                </p>
              </div>
            )}
            {duel && done && (
              <section className="victory duelEnd">
                <div className="line">
                  <Swords />
                  <div>
                    <strong>
                      Game {league.games.length} · {league.games.at(-1).reason}
                    </strong>
                    <h2>
                      {league.games.at(-1).result === "½–½"
                        ? "Draw"
                        : who(
                            league.games.at(-1)[
                              league.games.at(-1).result === "1–0"
                                ? "white"
                                : "black"
                            ],
                          ).name + " wins"}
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
                      Request rematch
                    </button>
                  ) : league.rematch === me ? (
                    <>
                      Rematch requested
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => rematch("cancelRematch")}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => rematch("acceptRematch")}
                      >
                        Accept rematch
                      </button>
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => rematch("declineRematch")}
                      >
                        Decline
                      </button>
                    </>
                  )}
                </div>
              </section>
            )}
            {done && !duel && completed > 0 && (
              <section className="victory">
                <div className="line">
                  <Trophy />
                  <div>
                    <strong>
                      {champions.length > 1
                        ? "Joint champions"
                        : "League champion"}
                    </strong>
                    <h2>{champions.map((p) => p.name).join(" & ")}</h2>
                  </div>
                </div>
                <b>
                  {!league.champion && ranked[0].points + " pts · "}
                  {completed} games played
                </b>
                <button
                  className="outline"
                  onClick={() => show("Create tournament")}
                >
                  <Plus />
                  New season
                </button>
              </section>
            )}
            {league.byes?.some(
              (b) => b.round === league.games.at(-1)?.round && b.id === me,
            ) &&
              !done && (
                <p className="message">
                  You have a bye this round and receive a win’s points.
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
                    Play against{" "}
                    {
                      who(
                        suggested.white === me
                          ? suggested.black
                          : suggested.white,
                      ).name
                    }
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
                        ? "Waiting for your opponent"
                        : !host
                          ? "Waiting for the host"
                          : early
                            ? "Waiting for players"
                            : "Everyone’s here"}
                    </h2>
                  </div>
                  <p>
                    {duel
                      ? "Send the invite to a friend. The board opens here when they join."
                      : !host
                        ? "You’re in. The tournament will open here when the host starts it."
                        : early
                          ? "Share this link with your group. Anyone with the link can take an open seat."
                          : "All seats are filled. Start the tournament when you’re ready."}
                  </p>
                  {canInvite && (
                    <div className="joinCode">
                      <div>
                        <small>Invite code</small>
                        <code>{league.code}</code>
                      </div>
                      <button className="primary" onClick={() => copy(link)}>
                        <Copy />
                        Copy invite link
                      </button>
                    </div>
                  )}
                </div>
                <div className="lobbyBody">
                  <div className="row">
                    <h3>Players</h3>
                    <span className="muted">
                      {league.players.length} of {league.capacity} joined
                    </span>
                  </div>
                  <div className="roster">
                    {league.players.map((p, i) => (
                      <div className="line member" key={p.id}>
                        {avatar(p.id)}
                        {p.name}
                        {p.id === me ? " (you)" : ""}
                        {!i && <Crown />}
                        <Check className="ready" />
                      </div>
                    ))}
                    {Array.from(
                      { length: league.capacity - league.players.length },
                      (_, i) => (
                        <div className="line member vacant" key={i}>
                          <UserPlus />
                          Open seat
                        </div>
                      ),
                    )}
                  </div>
                  {duel ? (
                    <p>
                      You play {league.hostColor}. White moves first. Colors
                      swap after each accepted rematch.
                    </p>
                  ) : (
                    <p>{eventSummary(league)}</p>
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
                          ? "Need " + minimumPlayers + " players to start"
                          : early
                            ? "Start with " + league.players.length
                            : "Start league"}
                      </button>
                    </div>
                  )}
                  <button
                    className="link recovery"
                    onClick={() => show("My seat")}
                  >
                    <KeyRound />
                    Save my private sign-in link
                  </button>
                </div>
              </section>
            ) : page === "Play" && !game ? (
              <section className="card lobbyBody">
                <h2>{done ? "Arena finished" : "Arena open"}</h2>
                <p>
                  {done
                    ? "There were no completed matches."
                    : "Click Find opponent to enter the queue. You can play again after every result."}
                </p>
              </section>
            ) : page === "Play" ? (
              <>
                <Play
                  key={league.code + ":" + game.id}
                  {...{ league, game, me, avatar, who, isDemo, act, show }}
                  blocked={busy || (!isDemo && !online)}
                  standings={table(true)}
                  duel={duel}
                  next={() => setPage("Schedule")}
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
                      Host · Record a no-show
                    </button>
                  )}
              </>
            ) : page === "Standings" ? (
              table()
            ) : (
              <Fixtures
                key={league.code}
                l={league}
                me={me}
                who={who}
                openGame={openGame}
              />
            )}
            {isDemo && (
              <div className="demoFoot">
                Practice game · Play both sides here.{" "}
                {
                  <button
                    className="link"
                    onClick={() => show("Create tournament")}
                  >
                    Start a tournament with friends
                  </button>
                }
              </div>
            )}
          </main>
        </>
      )}
      {notice && !modal && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {modal && (
        <Modal key={modal} title={modal} close={close}>
          {modal === "Create game" ? (
            <GameChoices show={show} practice={() => leaveRoom(true)} />
          ) : modal === "Record a forfeit" ? (
            <>
              <p>
                Choose the absent player. Their opponent receives a win. This is
                final.
              </p>
              {["white", "black"].map((side) => (
                <button
                  key={side}
                  className="switch"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Record a forfeit loss for " +
                          who(game[side]).name +
                          "?",
                      )
                    ) {
                      act({ type: "forfeit", absent: side });
                      close();
                    }
                  }}
                >
                  {who(game[side]).name} absent
                </button>
              ))}
            </>
          ) : modal === "My seat" ? (
            <>
              <h3>
                {who(me)?.name} · {league.name}
              </h3>
              <p>
                This browser remembers you. Save your personal link to play from
                another device. Anyone with this link can play as you. Keep it
                private.
              </p>
              <label>
                Private sign-in link
                <input
                  type={reveal ? "text" : "password"}
                  readOnly
                  value={personal}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button className="link" onClick={() => setReveal(!reveal)}>
                {reveal ? "Hide private link" : "Show private link"}
              </button>
              <button
                className="primary"
                onClick={() =>
                  copy(personal, "Private link copied. Keep it safe.")
                }
              >
                <KeyRound />
                Copy private link
              </button>
              <button
                className="switch"
                onClick={() => {
                  if (
                    confirm(
                      "Have you saved your private link? You will need it to get back into this game.",
                    )
                  ) {
                    remember(league.code, null);
                    leaveRoom();
                  }
                }}
              >
                Sign out of this game
              </button>
            </>
          ) : modal === "My games" ? (
            <MyGames seats={saved()} {...{ resume, busy, show }} />
          ) : modal === "Invite players" && canInvite ? (
            <>
              <p>
                Anyone with this link can take an open seat. Send it only to
                your friends.
              </p>
              <label>
                {duel ? "Duel code" : "League code"}
                <input
                  readOnly
                  value={league.code}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <label>
                Invite link
                <input
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button className="primary" onClick={() => copy(link)}>
                <Copy />
                Copy invite link
              </button>
            </>
          ) : ["Resign game", "Reset board", "Agree to draw"].includes(
              modal,
            ) ? (
            <>
              <p>
                {modal === "Reset board"
                  ? "Clear this demo match and return to the starting position?"
                  : modal === "Agree to draw"
                    ? "End this practice match with one point for each player?"
                    : duel
                      ? "Resign this duel? Your opponent wins this game."
                      : "Resign and give your opponent the win? This cannot be undone."}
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
                {modal}
              </button>
            </>
          ) : (
            <form onSubmit={form}>
              {modal === "Start league" ? (
                <>
                  {early && (
                    <p className="summary">
                      Lock the roster at {league.players.length} players? Any
                      remaining seats will close.
                    </p>
                  )}
                  <p>
                    {eventSummary(roster)}{" "}
                    {arena
                      ? "The arena timer starts immediately."
                      : "The roster locks when you start."}
                  </p>
                  {expected !== league.players.length && (
                    <p className="message">
                      A player just joined. Reopen this dialog to confirm the
                      new roster.
                    </p>
                  )}
                  {arena ? (
                    <input type="hidden" name="start" value={weekend()} />
                  ) : (
                    <label>
                      Suggested start date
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
                      Invite link or code
                      <input
                        name="code"
                        required
                        placeholder="16-character code"
                        defaultValue={
                          modal === "Join game" ? "" : inviteCode || ""
                        }
                      />
                    </label>
                  )}
                  <label>
                    Your display name
                    <input
                      required
                      autoComplete="nickname"
                      name="name"
                      maxLength={22}
                      placeholder="Your name"
                    />
                  </label>
                </>
              )}
              {modal !== "Start league" && (
                <p>
                  Save your private link under My seat to return on another
                  device.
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
                  ? "Connecting…"
                  : modal === "1 vs 1 duel"
                    ? "Create duel"
                    : modal}
              </button>
            </form>
          )}
          {notice && (
            <p role="status" className="message">
              {notice}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
