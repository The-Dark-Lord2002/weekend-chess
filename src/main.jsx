import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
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
  ArrowRight,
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

const prefix =
  "wc1:" +
  location.pathname +
  ":" +
  (import.meta.env.VITE_SERVER_URL || "local") +
  ":";
const get = (key) => JSON.parse(localStorage.getItem(prefix + key) || "null");
const put = (key, val) =>
  localStorage.setItem(prefix + key, JSON.stringify(val));
const saved = () => get("seats") || {};
const demoOnly = import.meta.env.VITE_DEMO_ONLY === "true";
const inviteCode = !demoOnly && new URLSearchParams(location.hash.slice(1))
  .get("join")
  ?.trim()
  .toUpperCase();
const initialCode = !demoOnly && (inviteCode || get("active"));
const demo = () => get("demo") || demoLeague();
const socket = io(import.meta.env.VITE_SERVER_URL || location.origin, {
  autoConnect: false,
  transports: ["websocket", "polling"],
  tryAllTransports: true,
});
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
    inviteCode && !saved()[inviteCode] ? "Join league" : "",
  );
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(false);
  const active = useRef(null),
    timer = useRef(),
    pending = useRef(false);
  const isDemo = league.code === "demo";
  const game =
    league.games.find((g) => g.id === match) ||
    league.games.find(
      (g) => !g.result && (isDemo || [g.white, g.black].includes(me)),
    ) ||
    league.games[0];
  const lobby = !league.games.length;
  const host = league.players[0].id === me;
  const link = location.origin + location.pathname + "#join=" + league.code;
  function notify(s) {
    clearTimeout(timer.current);
    setNotice(s);
    timer.current = setTimeout(() => setNotice(""), 4200);
  }
  function show(s) {
    setNotice("");
    setModal(s);
  }
  function close() {
    show("");
    if (location.hash) history.replaceState(null, "", location.pathname);
  }
  async function request(message) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      if (!socket.connected) {
        socket.connect();
        await new Promise((resolve, reject) => {
          const onConnect = () => {
            clearTimeout(t);
            resolve();
          };
          const t = setTimeout(() => {
            socket.off("connect", onConnect);
            reject(
              Error("Server unavailable. Check your connection and try again."),
            );
          }, 12000);
          socket.once("connect", onConnect);
        });
      }
      const res = await socket.timeout(10000).emitWithAck("request", message);
      if (res.error) throw Error(res.error);
      return res;
    } catch (e) {
      notify(e.message);
      if (active.current && !socket.connected) setOnline(false);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function enter(data, reconnect = false) {
    const res = await request(data);
    if (!res) return;
    const { league: l, player, token } = res;
    const code = l.code;
    if (token) put("seats", { ...saved(), [code]: { token, name: l.name } });
    active.current = code;
    put("active", code);
    setLeague(l);
    setMe(player);
    setOnline(true);
    if (!reconnect) {
      setMatch(null);
      setPage("Play");
      close();
      history.replaceState(null, "", location.pathname);
    }
  }
  function resume(code, reconnect = false) {
    if (code === "demo") {
      active.current = null;
      socket.disconnect();
      put("active", null);
      setMe(null);
      setLeague(demo());
      setPage("Play");
      setMatch(null);
      close();
      history.replaceState(null, "", location.pathname);
    } else if (saved()[code])
      enter({ type: "resume", code, token: saved()[code].token }, reconnect);
  }
  useEffect(() => {
    socket.on("state", (l) => {
      if (l.code === active.current) setLeague(l);
    });
    socket.on("disconnect", () => setOnline(false));
    socket.on("connect", () => {
      if (active.current && !pending.current) resume(active.current, true);
    });
    if (initialCode && saved()[initialCode]) resume(initialCode);
    const hash = () => location.reload();
    window.addEventListener("hashchange", hash);
    return () => {
      socket.off();
      socket.disconnect();
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  useEffect(() => {
    if (game && match === null) setMatch(game.id);
  }, [game, match]);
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
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Invite link copied.");
    } catch {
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
    else {
      const code = fields.code.split("#join=").pop().trim().toUpperCase();
      if (saved()[code]) resume(code);
      else enter({ ...fields, code, type: "join" });
    }
  }
  const who = (id) => league.players.find((p) => p.id === id);
  const avatar = (id) => (
    <Avatar index={league.players.findIndex((p) => p.id === id)} />
  );
  const ranked = standings(league);
  function table(short = false) {
    return (
      <section className={"card ranks " + (short ? "compact" : "")}>
        <div className="cardHead row">
          <h3>
            <Trophy /> {short ? "Standings" : "League standings"}
          </h3>
          {short ? (
            <button className="link" onClick={() => setPage("Standings")}>
              View all <ArrowRight />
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
              <tr key={p.id}>
                <td>{i + 1}</td>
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
            Win 1 point · Draw ½ point · Loss 0 points. Ties are sorted by wins,
            then name.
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
                onClick={() => setPage(title)}
              >
                <Icon />
                {title}
              </button>
            ))}
          </nav>
          {!demoOnly && (
            <div className="line actions">
              <button className="plain" onClick={() => show("Join league")}>
                Join league
              </button>
              <button className="primary" onClick={() => show("Create league")}>
                <Plus />
                Create league
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
        <div className="title row">
          <div className="line">
            <button
              className="leagueTitle"
              onClick={() => show("Switch league")}
            >
              <h1>{league.name}</h1>
              <ChevronDown />
            </button>
            {isDemo ? (
              <span className="tag">Demo</span>
            ) : (
              <span className={"tag " + (online ? "live" : "")}>
                {online ? "Online" : "Offline"}
              </span>
            )}
          </div>
          <div className="line meta">
            {game && page === "Play" && (
              <>
                <CalendarDays />
                Round {game.round} of {league.games.at(-1).round}
                <i />
              </>
            )}
            <Users />
            {league.players.length} players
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
            <button className="link" onClick={() => resume(league.code, true)}>
              Retry
            </button>
          </p>
        )}
        {lobby ? (
          <section className="card lobby">
            <h2>League lobby</h2>
            <p>
              Invite 2–16 players including the host. Once the host starts the
              league, the roster locks and the schedule appears.
            </p>
            {league.players.map((p, i) => (
              <div className="line member" key={p.id}>
                {avatar(p.id)}
                {p.name}
                {p.id === me ? " (you)" : ""}
                {!i && <Crown />}
              </div>
            ))}
            <div className="line buttons">
              <button
                className="outline"
                onClick={() => show("Invite players")}
              >
                <Link2 /> Share invite
              </button>
              {host ? (
                <button
                  className="primary"
                  disabled={league.players.length < 2}
                  onClick={() => show("Start league")}
                >
                  Start league <ArrowRight />
                </button>
              ) : (
                <span>Waiting for the host</span>
              )}
            </div>
          </section>
        ) : page === "Play" ? (
          <Play
            key={league.code + ":" + game.id}
            {...{ league, game, me, avatar, who, isDemo, act, show }}
            blocked={busy || (!isDemo && !online)}
            standings={table(true)}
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
                    <h3>Round {i + 1}</h3>
                    <span className="muted">{roundDate(league, i + 1)}</span>
                  </div>
                  {games.map((g) => (
                    <button
                      className="fixture"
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
                      <strong>{g.result || "vs"}</strong>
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
            Demo league · Play both sides on this device.{" "}
            {!demoOnly && (
              <button className="link" onClick={() => show("Create league")}>
                Create a league to play online
              </button>
            )}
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
          {modal === "Switch league" ? (
            <>
              <p>Leagues saved in this browser</p>
              {[
                ["demo", { name: "Sunday Knights · Demo" }],
                ...Object.entries(saved()),
              ].map(([code, l]) => (
                <button
                  disabled={busy}
                  className="switch"
                  key={code}
                  onClick={() => resume(code)}
                >
                  {l.name}
                  <ChevronRight />
                </button>
              ))}
            </>
          ) : modal === "Invite players" ? (
            <>
              <p>
                Anyone with this link can take a seat until the league starts.
                Send it only to your friends.
              </p>
              <label>
                League code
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
                    ? "End this demo match with half a point for each player?"
                    : "Resign this game and give your opponent one point? This cannot be undone."}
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
                    Lock the roster and schedule one round per week. Pick a
                    Friday, Saturday or Sunday. All matches can be played at any
                    time.
                  </p>
                  <label>
                    First weekend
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
                    Use the same browser to return to your seat. Clearing site
                    data removes your access.
                  </p>
                  {modal === "Create league" ? (
                    <label>
                      League name
                      <input
                        name="league"
                        required
                        maxLength={38}
                        placeholder="Sunday Knights"
                      />
                    </label>
                  ) : (
                    <label>
                      Invite link or code
                      <input
                        name="code"
                        required
                        placeholder="12-character code"
                        defaultValue={inviteCode || ""}
                      />
                    </label>
                  )}
                  <label>
                    Your display name
                    <input
                      required
                      name="name"
                      maxLength={22}
                      placeholder="Your name"
                    />
                  </label>
                </>
              )}
              <button className="primary" disabled={busy}>
                {busy ? "Connecting…" : modal}
                <ArrowRight />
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
