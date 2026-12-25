import React from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Crown,
  FileDown,
  History,
  KeyRound,
  Link2,
  Monitor,
  Network,
  Plus,
  Swords,
} from "lucide-react";
import { useLanguage } from "./Language";

export function jumpTo(id) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView?.({
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}

function Path({ steps }) {
  const { t } = useLanguage();
  return (
    <ol className="buttonPath">
      {steps.map((step, i) => (
        <li key={step}>
          {i > 0 && (
            <ChevronRight className="forwardArrow" aria-hidden="true" />
          )}
          <span>{t(step)}</span>
        </li>
      ))}
    </ol>
  );
}

export function SiteGuide({ practice, show }) {
  const { t } = useLanguage();
  const topics = [
    ["host", Plus, t("Create game")],
    ["invite", Crown, t("Invite your friends")],
    ["join", Link2, t("Join game")],
    ["play", Swords, t("Play")],
    ["watch", Network, t("Match map")],
    ["score", FileDown, t("Standings")],
    ["return", KeyRound, t("My games")],
  ];
  const content = [
    <>
      <p>
        {t(
          "Choose a nickname. No email, password or public profile is required. Players in your room can see your nickname, moves and results.",
        )}
      </p>
      <Path steps={["Create game", "1 vs 1", "Create duel"]} />
      <p>
        {t(
          "Choose a clock, a color or Random, and your display name. The board opens when your friend joins.",
        )}
      </p>
      <Path steps={["Create game", "Tournament", "Create tournament"]} />
      <p>
        {t(
          "Choose the format, player count including yourself, scoring if available, and clock. Enter a league name and your display name.",
        )}
      </p>
      <div className="directActions">
        <button className="primary" onClick={() => show("Create game")}>
          <Plus />
          {t("Create game")}
        </button>
        <a href="#learn/formats">
          <BookOpen />
          {t("Tournament formats")}
        </a>
      </div>
    </>,
    <>
      <Path steps={["Copy invite link"]} />
      <p>
        {t(
          "Share the invite with friends. Anyone with it can take an open seat before play starts. Keep your private sign-in link to yourself. Anyone with that link can play as you.",
        )}
      </p>
      <p>
        {t(
          "An empty room expires after one hour. Only the host can start the tournament. Starting closes any remaining seats.",
        )}
      </p>
      <Path steps={["Start league"]} />
      <p>
        {t("Dates are suggestions.")} {t("The arena timer starts immediately.")}
      </p>
    </>,
    <>
      <p>
        {t(
          "Open the invitation or paste the link or 16-character code into Join game. Enter your display name and confirm. In a tournament, wait for the host to start.",
        )}
      </p>
      <button className="outline" onClick={() => show("Join game")}>
        <Link2 />
        {t("Join game")}
      </button>
    </>,
    <>
      <Path steps={["Match map", "My matches", "Play"]} />
      <p>
        {t(
          "Pick your pairing. For a timed game both players select Ready to play. In an arena, use Find opponent instead.",
        )}
      </p>
      <p>
        {t(
          "On your turn, tap a piece and a marked square, or drag the piece. Dots show moves and rings show captures. A pawn reaching the last row asks you to choose a piece.",
        )}
      </p>
      <p>
        {t(
          "Use the arrows to review moves. Return to the latest position to play. The clock keeps running even if you leave.",
        )}
      </p>
      <p>
        {t(
          "A draw offer needs your opponent’s approval. Resigning ends the game immediately. In a duel, both players must agree to a rematch.",
        )}
      </p>
      <button className="outline" onClick={practice}>
        <Monitor />
        {t("Practice on this device")}
      </button>
    </>,
    <>
      <p>
        {t("Select a player to see their games.")}{" "}
        {t(
          "Only the two assigned players can move. Other members of the room can watch a live board or replay a finished game.",
        )}
      </p>
      <Path steps={["Match map", "Live", "Watch"]} />
      <p>
        {t(
          "Only the host can record a no-show, and only before the game starts. The other player wins.",
        )}
      </p>
    </>,
    <>
      <p>
        {t(
          "Standings update after each game. When the tournament ends, watch the podium or replay the ceremony.",
        )}
      </p>
      <Path
        steps={[
          "Standings",
          "Results PDF",
          "PDF language",
          "Create PDF",
          "Download PDF",
        ]}
      />
      <p>
        {t(
          "Choose a language and optionally include individual game times. Download the file or share it on supported devices.",
        )}
      </p>
    </>,
    <>
      <p>
        {t(
          "This browser remembers you. Save your personal link to play from another device. Anyone with this link can play as you. Keep it private.",
        )}
      </p>
      <Path steps={["My seat", "Copy private link"]} />
      <div className="directActions">
        <button className="outline" onClick={() => show("My games")}>
          <History />
          {t("My games")}
        </button>
        <a href="#privacy">
          {t("How we remember your seat")}
          <ArrowRight className="forwardArrow" />
        </a>
      </div>
    </>,
  ];
  return (
    <article className="homeWrap resources siteGuide">
      <div className="guideMenu">
        <h1>{t("Site guide")}</h1>
        <p className="guideLead">
          {t(
            "Start a room, join a friend or try both sides in practice. You can play without an account.",
          )}
        </p>
        <button className="primary" onClick={practice}>
          <Monitor />
          {t("Practice")}
        </button>
        <div className="topicLinks">
          {topics.map(([id, Icon, label]) => (
            <button key={id} onClick={() => jumpTo(id)}>
              <Icon aria-hidden="true" />
              {label}
              <ChevronRight aria-hidden="true" className="forwardArrow" />
            </button>
          ))}
        </div>
        <a href="#learn">
          <BookOpen />
          {t("Learn chess")}
        </a>
      </div>
      <div className="guideSteps">
        {topics.map(([id, , label], i) => (
          <section
            key={id}
            id={id}
            tabIndex={-1}
            aria-labelledby={id + "Title"}
          >
            <h2 id={id + "Title"}>
              <span aria-hidden="true">{i + 1}</span>
              {label}
            </h2>
            {content[i]}
          </section>
        ))}
      </div>
    </article>
  );
}
