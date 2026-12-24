import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { generateKey, remember, saved, send } from "./online.js";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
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
  Link2,
  UserPlus,
} from "lucide-react";
import { Avatar } from "./art";
import { Play } from "./play";
import {
  demoLeague,
  roundDate,
  standings,
  updateGame,
  weekend,
} from "./league";
import "./style.css";

const prefix = "wc2:";
const get = (key) => JSON.parse(localStorage.getItem(prefix + key) || "null");
const put = (key, val) =>
  localStorage.setItem(prefix + key, JSON.stringify(val));
const hash = new URLSearchParams(location.hash.slice(1));
const inviteCode = (hash.get("duel") || hash.get("join"))?.trim().toUpperCase();
const recovery = hash.get("seat")?.split(".");
const initialCode = recovery?.[0] || inviteCode || get("active");
const demo = () => get("demo") || demoLeague();
const home = location.origin + location.pathname;
if (recovery) history.replaceState(null, "", location.pathname);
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
  const ownOpen = league.games.filter(
    (g) => !g.result && [g.white, g.black].includes(me),
  );
  const suggested =
    ownOpen.find(
      (g) =>
        g.moves.length > 0 && g[g.moves.length % 2 ? "black" : "white"] === me,
    ) || ownOpen[0];
  const game =
    league.games.find((g) => g.id === match) ||
    (duel ? league.games.at(-1) : suggested) ||
    league.games.find(
      (g) => !g.result && (isDemo || [g.white, g.black].includes(me)),
    ) ||
    league.games[0];
  const lobby = !league.games.length;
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
    if (location.hash) history.replaceState(null, "", location.pathname);
  }
  const rev = useRef(0);
  const credentials = useRef(null);
  const [reveal, setReveal] = useState(false);
  const [capacity, setCapacity] = useState(4);
  const [twice, setTwice] = useState(false);
  const [restoring, setRestoring] = useState(
    !!(recovery || saved()[initialCode]),
  );
  const [returnError, setReturnError] = useState("");
  function receive(res) {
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
      const data = await send({ ...message, token });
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
      if (data.type === "resume" && !active.current)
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
    put("active", l.code);
    active.current = l.code;
    rev.current = 0;
    receive(res);
    setReturnError("");
    setRestoring(false);
    setMatch(null);
    setPage(
      !l.duel && l.games.length && l.games.every((g) => g.result)
        ? "Standings"
        : "Play",
    );
    close();
    history.replaceState(null, "", location.pathname);
  }
  function resume(code) {
    if (code === "demo") {
      active.current = null;
      credentials.current = null;
      put("active", null);
      setMe(null);
      setLeague(demo());
      setPage("Play");
      setMatch(null);
      setReturnError("");
      setRestoring(false);
      close();
    } else if (saved()[code])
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
    const interval = setInterval(poll, 1800);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [league.code]);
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
  function form(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    if (modal === "Start league")
      request({ type: "start", code: league.code, ...fields }).then((r) => {
        if (r) close();
      });
    else if (modal === "Create league") enter({ type: "create", ...fields });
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
  const completed = league.games.filter((g) => g.result).length;
  const done = completed > 0 && completed === league.games.length;
  const champions = ranked.filter((p) => p.rank === 1);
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
              {league.games.filter((g) => g.result).length} of{" "}
              {league.games.length} played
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
              <th>Pts</th>
            </tr>
          </thead>
          <tbody>
            {ranked.slice(0, short ? 4 : 16).map((p, i) => (
              <tr key={p.id} className={p.id === me ? "mine" : ""}>
                <td>
                  {done && p.rank === 1 ? <Crown className="gold" /> : p.rank}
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
                <td>{p.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!short && (
          <p className="foot">
            Win 3 pts · Draw 1 pt · Loss 0 pts. Ties go to the most wins, then
            points in games between the tied players. If still tied, players
            share the rank.
          </p>
        )}
      </section>
    );
  }
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="brand">
            <img src="./rook.svg" alt="" />
            Weekend Chess
          </div>
          <nav>
            {nav.map(([title, Icon]) => (
              <button
                key={title}
                className={page === title ? "active" : ""}
                onClick={() => {
                  if (lobby)
                    notify(
                      duel
                        ? "Waiting for your opponent to join."
                        : "The host can start once all seats are filled.",
                    );
                  else setPage(title);
                }}
              >
                <Icon />
                {duel
                  ? { Standings: "Score", Schedule: "History" }[title] || title
                  : title}
              </button>
            ))}
          </nav>
          <div className="line actions">
            <button className="plain" onClick={() => show("Join game")}>
              Join<span className="wideText"> game</span>
            </button>
            <button
              className="outline duelAction"
              onClick={() => show("1 vs 1 duel")}
            >
              <Swords />1 vs 1
            </button>
            <button className="primary" onClick={() => show("Create league")}>
              <Plus />
              Create league
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {returnError && (
          <p className="message">
            {returnError}{" "}
            <button className="link" onClick={initial}>
              Retry
            </button>{" "}
            ·{" "}
            <button className="link" onClick={() => resume("demo")}>
              Close
            </button>
          </p>
        )}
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
                {duel ? "Game" : "Round"} {game.round} of{" "}
                {league.games.at(-1).round}
                <i />
              </>
            )}
            <Users />
            {league.players.length}
            {lobby ? "/" + league.capacity : ""} players
            {!isDemo && lobby && (
              <button
                className="primary"
                onClick={() => show("Invite players")}
              >
                <UserPlus />
                Invite
              </button>
            )}
          </div>
        </div>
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
              {completed} of {league.games.length} played · Pick any match to
              play or watch. {!duel && "Dates are suggestions."}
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
        {done && !duel && (
          <section className="victory">
            <div className="line">
              <Trophy />
              <div>
                <strong>
                  {champions.length > 1 ? "Joint champions" : "League champion"}
                </strong>
                <h2>{champions.map((p) => p.name).join(" & ")}</h2>
              </div>
            </div>
            <b>
              {ranked[0].points} pts · {completed} games played
            </b>
            <button className="outline" onClick={() => show("Create league")}>
              <Plus />
              New season
            </button>
          </section>
        )}
        {!lobby &&
          !isDemo &&
          page === "Play" &&
          suggested &&
          (game.result || ![game.white, game.black].includes(me)) && (
            <div className="jump">
              <button className="primary" onClick={() => openGame(suggested)}>
                <Swords />
                Play against{" "}
                {
                  who(
                    suggested.white === me ? suggested.black : suggested.white,
                  ).name
                }
              </button>
            </div>
          )}
        {lobby ? (
          <section className="card lobby">
            <div className="lobbyTop">
              <div className="line">
                <Users />
                <h2>{duel ? "Invite your opponent" : "League lobby"}</h2>
              </div>
              <p>
                {duel
                  ? "Send the link to one friend. Your game starts as soon as they join."
                  : league.players.length === league.capacity
                    ? "Everyone is here. The host can start the season."
                    : "Share this invite with your friends. Each player joins from their own device."}
              </p>
              <div className="joinCode">
                <code>{league.code}</code>
                <button className="primary" onClick={() => copy(link)}>
                  <Copy />
                  Copy invite link
                </button>
              </div>
            </div>
            <div className="lobbyBody">
              <div className="row">
                <h3>Players</h3>
                <span className="muted">
                  {league.players.length} of {league.capacity} joined
                </span>
              </div>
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
              {duel ? (
                <p>
                  You play {league.hostColor}. White moves first. Colors swap
                  after each accepted rematch.
                </p>
              ) : (
                <p>
                  {league.twice ? "Home and away" : "Single round-robin"} ·{" "}
                  {league.capacity *
                    (league.capacity - 1) *
                    (league.twice ? 1 : 0.5)}{" "}
                  games · Win 3, draw 1, loss 0
                </p>
              )}
              <div className="line buttons">
                <button
                  className="outline"
                  onClick={() => show("Invite players")}
                >
                  <Link2 /> Share invite
                </button>
                {duel ? (
                  <span>Waiting for opponent</span>
                ) : host ? (
                  <button
                    className="primary"
                    disabled={
                      league.players.length !== league.capacity ||
                      busy ||
                      !online
                    }
                    onClick={() => show("Start league")}
                  >
                    Start league
                  </button>
                ) : (
                  <span>Waiting for the host</span>
                )}
              </div>
              <button className="link recovery" onClick={() => show("My seat")}>
                <KeyRound />
                Save my private sign-in link
              </button>
            </div>
          </section>
        ) : page === "Play" ? (
          <Play
            key={league.code + ":" + game.id}
            {...{ league, game, me, avatar, who, isDemo, act, show }}
            blocked={busy || (!isDemo && !online)}
            standings={table(true)}
            duel={duel}
            next={() => setPage("Schedule")}
          />
        ) : page === "Standings" ? (
          table()
        ) : (
          <div className="schedule">
            {Array.from({ length: league.games.at(-1).round }, (_, i) => {
              const games = league.games.filter((g) => g.round === i + 1);
              const bye = league.players.find(
                (p) => !games.some((g) => [g.white, g.black].includes(p.id)),
              );
              return (
                <section className="card" key={i}>
                  <div className="row cardHead">
                    <h3>
                      {duel ? "Game" : "Round"} {i + 1}
                    </h3>
                    <span className="muted">
                      {duel
                        ? games[0].reason || "In progress"
                        : roundDate(league, i + 1)}
                    </span>
                  </div>
                  {games.map((g) => (
                    <button
                      className={
                        "fixture " +
                        (!g.result &&
                        g[g.moves.length % 2 ? "black" : "white"] === me
                          ? "myturn"
                          : "")
                      }
                      key={g.id}
                      onClick={() => {
                        setMatch(g.id);
                        setPage("Play");
                        window.scrollTo(0, 0);
                      }}
                    >
                      <span>
                        <i className="stone" />
                        {who(g.white).name}
                        {g.white === me ? " (you)" : ""}
                      </span>
                      <strong>
                        {g.result || (g.moves.length ? "In play" : "vs")}
                      </strong>
                      <span>
                        <i className="stone black" />
                        {who(g.black).name}
                        {g.black === me ? " (you)" : ""}
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                  {bye && <p className="foot">Bye · {bye.name}</p>}
                </section>
              );
            })}
          </div>
        )}
        {isDemo && (
          <div className="demoFoot">
            Practice game · Play both sides here.{" "}
            {
              <button className="link" onClick={() => show("Create league")}>
                Create a league to play online
              </button>
            }
          </div>
        )}
      </main>
      {notice && !modal && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "My seat" ? (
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
                    resume("demo");
                  }
                }}
              >
                Sign out of this game
              </button>
            </>
          ) : modal === "My games" ? (
            <>
              <p>Leagues and duels saved in this browser</p>
              {[
                ["demo", { name: "Sunday Knights · Practice" }],
                ...Object.entries(saved()),
              ].map(([code, l]) => (
                <button
                  disabled={busy}
                  className="switch"
                  key={code}
                  onClick={() => resume(code)}
                >
                  {l.name}
                  {l.player ? " · " + l.player : ""}
                  <ChevronRight />
                </button>
              ))}
            </>
          ) : modal === "Invite players" ? (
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
                      : "Resign this game and give your opponent three points? This cannot be undone."}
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
                  <p>
                    Lock the roster and create{" "}
                    {league.capacity *
                      (league.capacity - 1) *
                      (league.twice ? 1 : 0.5)}{" "}
                    matches. Round dates are weekly suggestions. You can play at
                    any time.
                  </p>
                  <label>
                    First round
                    <input
                      type="date"
                      name="start"
                      required
                      defaultValue={weekend()}
                    />
                  </label>
                </>
              ) : (
                <>
                  <p>
                    No account needed. Save your personal sign-in link under My
                    seat to play on another device.
                  </p>
                  {modal === "1 vs 1 duel" ? (
                    <>
                      <p className="summary">
                        Challenge one friend. Play immediately, then swap colors
                        for a rematch.
                      </p>
                      <label>
                        Your color
                        <select name="color" defaultValue="random">
                          <option value="random">Random</option>
                          <option value="white">White · Move first</option>
                          <option value="black">Black · Move second</option>
                        </select>
                      </label>
                    </>
                  ) : modal === "Create league" ? (
                    <>
                      <label>
                        Players including you
                        <select
                          name="capacity"
                          value={capacity}
                          onChange={(e) => setCapacity(Number(e.target.value))}
                        >
                          {Array.from({ length: 15 }, (_, i) => (
                            <option key={i} value={i + 2}>
                              {i + 2} players
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Season format
                        <select
                          name="format"
                          value={twice ? "return" : "single"}
                          onChange={(e) =>
                            setTwice(e.target.value === "return")
                          }
                        >
                          <option value="single">
                            Play each opponent once
                          </option>
                          <option value="return">
                            Home and away · Both colors
                          </option>
                        </select>
                      </label>
                      <p className="summary">
                        {(capacity - 1 + (capacity % 2)) * (twice ? 2 : 1)}{" "}
                        rounds · {capacity * (capacity - 1) * (twice ? 1 : 0.5)}{" "}
                        matches · 3 / 1 / 0 pts
                      </p>
                      <label>
                        League name
                        <input
                          name="league"
                          required
                          maxLength={38}
                          placeholder="Sunday Knights"
                        />
                      </label>
                    </>
                  ) : (
                    <label>
                      Invite link or code
                      <input
                        name="code"
                        required
                        placeholder="16-character code"
                        defaultValue={inviteCode || ""}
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
              <button className="primary" disabled={busy}>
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
