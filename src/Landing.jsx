import { LanguagePicker, useLanguage } from "./Language";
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

export function Landing({ show, children, practice }) {
  const { t } = useLanguage();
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
              {t("How it works")}
            </button>
            <LanguagePicker />
            <button className="outline" onClick={() => show("My games")}>
              <History />
              {t("My games")}
            </button>
          </div>
        </div>
      </header>
      <main>
        {children}
        <section className="homeWrap hero">
          <div className="intro">
            <h1>
              {t("Chess is better")}
              <br />
              <em>{t("with friends.")}</em>
            </h1>
            <p>
              {t(
                "Challenge a friend to a quick duel or host a tournament for up to 32 players. Play online and see who takes the crown.",
              )}
            </p>
            <div className="heroButtons line">
              <button className="primary" onClick={() => show("Create game")}>
                <Plus />
                {t("Create game")}
              </button>
              <button className="outline" onClick={() => show("Join game")}>
                <Link2 />
                {t("Join game")}
              </button>
              <button className="practiceAction" onClick={practice}>
                <Monitor />
                {t("Practice")}
              </button>
            </div>
            <div className="privateNote line">
              <LockKeyhole />
              {t("Invite-only rooms")} <span>·</span> {t("No account needed")}
            </div>
          </div>
          <div className="heroArt">
            <img src="./chess-set.webp" alt="" fetchPriority="high" />
          </div>
        </section>
        <section className="how" id="how">
          <div className="homeWrap">
            <h2>{t("How it works")}</h2>
            <div className="steps">
              <div>
                <span>
                  <Timer />
                </span>
                <h3>{t("Pick your pace")}</h3>
                <p>
                  {t(
                    "Try a three-minute blitz game, take your time with rapid, or play without a clock.",
                  )}
                </p>
              </div>
              <div>
                <span>
                  <Users />
                </span>
                <h3>{t("Invite your friends")}</h3>
                <p>
                  {t(
                    "Share your room link in the group chat. Friends can join from a phone or computer.",
                  )}
                </p>
              </div>
              <div>
                <span>
                  <Trophy />
                </span>
                <h3>{t("Play for first place")}</h3>
                <p>
                  {t(
                    "Run it back with a rematch or start a league. We’ll keep track of the scores and standings.",
                  )}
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
  const { t } = useLanguage();
  return (
    <div className="gameChoices">
      <button
        className="modeChoice"
        aria-label={t("1 vs 1")}
        onClick={() => show("1 vs 1 duel")}
      >
        <Swords />
        <span>
          <b>{t("1 vs 1 duel")}</b>
          {t("Play one friend and swap colors for a rematch.")}
        </span>
      </button>
      <button
        className="modeChoice"
        aria-label={t("Tournament")}
        onClick={() => show("Create tournament")}
      >
        <Trophy />
        <span>
          <b>{t("Tournament")}</b>
          {t("Play a league, Swiss, knockout or arena with up to 32 players.")}
        </span>
      </button>
      <button className="link" onClick={practice}>
        <Monitor />
        {t("Practice on this device")}
      </button>
    </div>
  );
}

export function MyGames({ seats, resume, busy, show }) {
  const { t } = useLanguage();
  const games = Object.entries(seats).reverse();
  return games.length ? (
    <>
      <p>{t("Games saved in this browser")}</p>
      {games.map(([code, l]) => (
        <button
          disabled={busy}
          className="switch savedGame"
          key={code}
          onClick={() => resume(code)}
        >
          {l.duel
            ? l.opponents?.length === 2
              ? l.opponents.join(" " + t("vs") + " ")
              : t("1 vs 1 duel")
            : l.name}{" "}
          · {l.player}
        </button>
      ))}
    </>
  ) : (
    <div className="emptyGames">
      <Gamepad2 />
      <h3>{t("No games saved yet")}</h3>
      <p>
        {t(
          "Games you create or join will appear here. To return from another device, open your private sign-in link.",
        )}
      </p>
      <button className="primary" onClick={() => show("Create game")}>
        {t("Create game")}
      </button>
      <button className="link" onClick={() => show("Join game")}>
        {t("Join game")}
      </button>
    </div>
  );
}
