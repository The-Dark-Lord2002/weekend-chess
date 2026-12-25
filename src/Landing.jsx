import { LanguagePicker, useLanguage } from "./Language";
import React from "react";
import { Avatar, Piece } from "./art";
import { menuHighlight } from "./menuHighlight";
import { SettingsButton } from "./Settings";
import { Learn } from "./Learn";
import { SiteGuide } from "./SiteGuide";
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  History,
  Info,
  ChevronRight,
  House,
  Menu,
  X,
  KeyRound,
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
      <span>Weekend Chess</span>
    </>
  );
}

const portfolio = "https://the-dark-lord2002.github.io/Portfolio/";

export function Landing({ page, show, children, practice }) {
  const privacy = page === "privacy";
  const about = page === "about" || privacy;
  const { t } = useLanguage();
  const [menu, setMenu] = React.useState(false);
  const menuButton = React.useRef(null);
  const header = React.useRef(null);
  React.useEffect(() => {
    if (!menu) return;
    function dismiss(event) {
      if (!header.current.contains(event.target)) setMenu(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  return (
    <div className="landing">
      <header
        ref={header}
        onClick={(event) => {
          if (!menuButton.current.contains(event.target)) setMenu(false);
        }}
      >
        <div className={"homeWrap row" + (page === "home" ? "" : " hasHome")}>
          <div className="line brandGroup">
            <a className="brand" href="#" aria-label={t("Weekend Chess home")}>
              <Brand />
            </a>
            {page !== "home" && (
              <a className="homeAction" href="#" aria-label={t("Home")}>
                <House aria-hidden="true" />
                <span>{t("Home")}</span>
              </a>
            )}
          </div>
          <div className="homeLinks line">
            <SettingsButton show={show} />
            <LanguagePicker />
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
          <div className="publicMenu">
            <button
              className="menuButton"
              ref={menuButton}
              aria-label={t("Menu")}
              aria-expanded={menu}
              aria-controls="pageLinks"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
            <div
              className="learnLinks"
              {...menuHighlight}
              id="pageLinks"
              role="navigation"
              data-open={menu}
            >
              <a
                href="#learn"
                aria-current={page.startsWith("learn") ? "page" : undefined}
              >
                <BookOpen aria-hidden="true" />
                {t("Learn chess")}
              </a>
              <a
                href="#guide"
                aria-current={page === "guide" ? "page" : undefined}
              >
                <Compass aria-hidden="true" />
                {t("Site guide")}
              </a>
              <a
                className="aboutLink"
                href="#about"
                aria-current={about ? "page" : undefined}
              >
                <Info aria-hidden="true" />
                {t("About")}
              </a>
            </div>
          </div>
        </div>
      </header>
      <main tabIndex={-1}>
        {children}
        {page.startsWith("learn") ? (
          <Learn page={page} practice={practice} />
        ) : page === "guide" ? (
          <SiteGuide practice={practice} show={show} />
        ) : about ? (
          <About show={show} privacy={privacy} />
        ) : (
          <Welcome show={show} practice={practice} />
        )}
      </main>
      {!about && (
        <footer className="homeWrap row homeFooter">
          <span>Weekend Chess · v1.0</span>
          <a href="#about">{t("About Weekend Chess")}</a>
        </footer>
      )}
    </div>
  );
}

function Welcome({ show, practice }) {
  const { t } = useLanguage();
  return (
    <>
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
          <a className="privateNote line" href="#privacy">
            <LockKeyhole aria-hidden="true" />
            <span>
              {t("Invite-only rooms")} · {t("No account needed")}
            </span>
            <ChevronRight aria-hidden="true" />
          </a>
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
          <div className="homeResources">
            <a href="#learn">
              <BookOpen /> {t("Learn chess")}
            </a>
            <a href="#guide">
              <Compass /> {t("Site guide")}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

function About({ show, privacy }) {
  const { t } = useLanguage();
  const details = React.useRef(null);
  React.useLayoutEffect(() => {
    if (!privacy) return;
    details.current.focus({ preventScroll: true });
    details.current.scrollIntoView?.({ block: "nearest" });
  }, [privacy]);
  return (
    <article className="homeWrap about">
      <div className="story">
        <h1>{t("About Weekend Chess")}</h1>
        <p className="opening">
          {t(
            "I’m a chess fan. When a friend asks, “One quick game?” I’m already thinking about my first move.",
          )}
        </p>
        <p>
          {t(
            "Creating an account takes time, and a public profile can reveal more than you want to share. I made Weekend Chess so you and a friend can play a single game without signing up.",
          )}
        </p>
        <div className="byline">
          <span className="signature">
            <Piece type="n" color="w" />
          </span>
          <div>
            <strong>
              <a href={portfolio} target="_blank" rel="noopener noreferrer">
                {t("Created by {creator}", {
                  creator: t("Mohammad Mahdi Arab"),
                })}{" "}
                <ArrowUpRight aria-hidden="true" />
              </a>
            </strong>
            <span>
              {t(
                "Frontend developer and master’s student in software engineering at Shahrood University of Technology.",
              )}
            </span>
            <span className="buildCredit">
              {t("Built with help from GPT-Codex.")}
            </span>
          </div>
        </div>
      </div>
      <section
        className="privacy"
        id="privacy"
        ref={details}
        tabIndex={-1}
        aria-labelledby="privacy-title"
      >
        <h2 id="privacy-title">{t("No account needed")}</h2>
        <h3>
          <Users aria-hidden="true" />
          {t("What other players see")}
        </h3>
        <p>
          {t(
            "Choose a nickname. No email, password or public profile is required. Players in your room can see your nickname, avatar, moves and results.",
          )}
        </p>
        <h3>
          <KeyRound aria-hidden="true" />
          {t("How we remember your seat")}
        </h3>
        <p>
          {t(
            "Your browser saves a private key for your seat. When you return, the server checks that key so you can pick up where you left off.",
          )}
        </p>
        <h3>
          <Link2 aria-hidden="true" />
          {t("Which link to share")}
        </h3>
        <p>
          {t(
            "Share the invite with friends. Anyone with it can take an open seat before play starts. Keep your private sign-in link to yourself. Anyone with that link can play as you.",
          )}
        </p>
      </section>
      <div className="heroButtons line">
        <button className="primary" onClick={() => show("Create game")}>
          <Plus />
          {t("Create game")}
        </button>
        <button className="outline" onClick={() => show("Join game")}>
          <Link2 />
          {t("Join game")}
        </button>
      </div>
    </article>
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
          {l.avatar && <Avatar id={l.avatar} />}
          <span>
            {l.duel
              ? l.opponents?.length === 2
                ? l.opponents.join(" " + t("vs") + " ")
                : t("1 vs 1 duel")
              : l.name}{" "}
            · {l.player}
          </span>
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
