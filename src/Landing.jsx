import React from "react";
import {
  History,
  Link2,
  LockKeyhole,
  Plus,
  Swords,
  Trophy,
  Timer,
  Users,
  Gamepad2,
  Monitor,
} from "lucide-react";

export function Brand() {
  return (
    <>
      <img src="./rook.svg" alt="" />
      Weekend Chess
    </>
  );
}

export function Landing({ show, children }) {
  const jump = () =>
    document.getElementById("how").scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  return (
    <div className="landing">
      <header>
        <div className="homeWrap row">
          <div className="brand">
            <Brand />
          </div>
          <div className="homeLinks line">
            <button className="howLink" onClick={jump}>
              How it works
            </button>
            <button className="outline" onClick={() => show("My games")}>
              <History />
              My games
            </button>
          </div>
        </div>
      </header>
      <main>
        {children}
        <section className="homeWrap hero">
          <div className="intro">
            <h1>
              Chess is better
              <br />
              <em>with friends.</em>
            </h1>
            <p>
              Challenge a friend to a quick duel or host a tournament for up to
              32 players. Play online and see who takes the crown.
            </p>
            <div className="heroButtons line">
              <button className="primary" onClick={() => show("Create game")}>
                <Plus />
                Create game
              </button>
              <button className="outline" onClick={() => show("Join game")}>
                <Link2 />
                Join game
              </button>
            </div>
            <div className="privateNote line">
              <LockKeyhole />
              Invite-only rooms <span>·</span> No account needed
            </div>
          </div>
          <div className="heroArt">
            <img src="./chess-set.webp" alt="" fetchPriority="high" />
          </div>
        </section>
        <section className="how" id="how">
          <div className="homeWrap">
            <h2>How it works</h2>
            <div className="steps">
              <div>
                <span>
                  <Timer />
                </span>
                <h3>Pick your pace</h3>
                <p>
                  Try a three-minute blitz game, take your time with rapid, or
                  play without a clock.
                </p>
              </div>
              <div>
                <span>
                  <Users />
                </span>
                <h3>Invite your friends</h3>
                <p>
                  Share your room link in the group chat. Friends can join from
                  a phone or computer.
                </p>
              </div>
              <div>
                <span>
                  <Trophy />
                </span>
                <h3>Play for first place</h3>
                <p>
                  Run it back with a rematch or start a league. We’ll keep track
                  of the scores and standings.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export function GameChoices({ show, practice }) {
  return (
    <div className="gameChoices">
      <button
        className="modeChoice"
        aria-label="1 vs 1"
        onClick={() => show("1 vs 1 duel")}
      >
        <Swords />
        <span>
          <b>1 vs 1 duel</b>Play one friend and swap colors for a rematch.
        </span>
      </button>
      <button
        className="modeChoice"
        aria-label="Tournament"
        onClick={() => show("Create tournament")}
      >
        <Trophy />
        <span>
          <b>Tournament</b>Play a league, Swiss, knockout or arena with up to 32
          players.
        </span>
      </button>
      <button className="link" onClick={practice}>
        <Monitor />
        Practice on this device
      </button>
    </div>
  );
}

export function MyGames({ seats, resume, busy, show }) {
  const games = Object.entries(seats).reverse();
  return games.length ? (
    <>
      <p>Games saved in this browser</p>
      {games.map(([code, l]) => (
        <button
          disabled={busy}
          className="switch savedGame"
          key={code}
          onClick={() => resume(code)}
        >
          {l.name} · {l.player}
        </button>
      ))}
    </>
  ) : (
    <div className="emptyGames">
      <Gamepad2 />
      <h3>No games saved yet</h3>
      <p>
        Games you create or join will appear here. To return from another
        device, open your private sign-in link.
      </p>
      <button className="primary" onClick={() => show("Create game")}>
        Create game
      </button>
      <button className="link" onClick={() => show("Join game")}>
        Join game
      </button>
    </div>
  );
}
