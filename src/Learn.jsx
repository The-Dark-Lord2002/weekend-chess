import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Monitor,
  Check,
  ChevronRight,
  Flag,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import { Piece } from "./art";
import { useLanguage } from "./Language";
import { Chess } from "chess.js";
import { diagram, lessons, openings, openingMoves } from "./lessons";
import { formats, presets, swissDefault, groupPlan } from "./competition";
import { description } from "./Tournament";

const names = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const types = Object.keys(names);
function instructions(t) {
  return [
    t(
      "Move one square forward, or two on the first move if both squares are clear. Capture one square diagonally forward.",
    ),
    t(
      "Move two squares in one direction and one sideways, like an L. The knight can jump over other pieces.",
    ),
    t("Move any distance diagonally. Each bishop stays on its starting color."),
    t("Move any distance along a row or column. Try capturing the pawn on d7."),
    t(
      "Move any distance along a row, column or diagonal. The queen combines the rook and bishop.",
    ),
    t(
      "Move one square in any direction. The king cannot enter an attacked square or stand next to the other king.",
    ),
    t(
      "Move your king two squares toward a rook. The rook crosses it. Both must be unmoved, with nothing between them. The king cannot start, cross or land in check.",
    ),
    t(
      "Black just pushed a pawn from d7 to d5. Only on this turn, your pawn can take it on d6 as if it had moved one square.",
    ),
    t(
      "Reach the last row with a pawn and choose a queen, rook, bishop or knight. You can have more than one queen.",
    ),
    t(
      "Find the queen move that checks the black king and leaves no escape. Your king can protect the queen.",
    ),
  ];
}

function TeachingBoard({
  chess,
  move,
  from,
  targets = [],
  onMove,
  flip = false,
  children,
}) {
  const { t } = useLanguage();
  const squares = chess.board().flat();
  if (flip) squares.reverse();
  return (
    <div
      className="lessonBoard"
      dir="ltr"
      role="group"
      aria-label={t("Chessboard")}
    >
      {squares.map((p, i) => {
        const n = flip ? 63 - i : i;
        const file = "abcdefgh"[n % 8],
          rank = 8 - Math.floor(n / 8),
          sq = file + rank;
        const destination = targets.find((m) => m.to === sq);
        const title =
          sq +
          (p
            ? " " +
              t("{color} {piece}", {
                color: t(p.color === "w" ? "white" : "black"),
                piece: t(names[p.type]),
              })
            : "");
        const className = [
          "sq",
          ((i % 8) + Math.floor(i / 8)) % 2 ? "dark" : "",
          sq === from && !move ? "picked" : "",
          destination ? (p ? "capture" : "target") : "",
          move && [from, move.to].includes(sq) ? "recent" : "",
          p?.type === "k" && p.color === chess.turn() && chess.inCheck()
            ? "check"
            : "",
        ].join(" ");
        const contents = (
          <>
            {i % 8 === 0 && <small className="rank">{rank}</small>}
            {i >= 56 && <small className="file">{file}</small>}
            {p && <Piece color={p.color} type={p.type} />}
          </>
        );
        return destination ? (
          <button
            type="button"
            className={className}
            key={sq}
            data-destination={sq}
            aria-label={from + " → " + title}
            onClick={() => onMove(destination)}
          >
            {contents}
          </button>
        ) : (
          <span
            className={className}
            key={sq}
            aria-label={p ? title : undefined}
            role={p ? "img" : undefined}
          >
            {contents}
          </span>
        );
      })}
      {children}
    </div>
  );
}

function LessonBoard({ lesson }) {
  const { t } = useLanguage();
  const [move, setMove] = useState(null);
  const [promotion, setPromotion] = useState(null);
  const { chess, targets } = useMemo(
    () => diagram(lesson, move),
    [lesson, move],
  );
  const puzzle = lesson.title === "Checkmate";
  const outcome = chess.isCheckmate()
    ? t("Checkmate")
    : chess.isStalemate()
      ? t("Stalemate")
      : chess.isInsufficientMaterial()
        ? t("Insufficient material")
        : chess.inCheck()
          ? t("In check")
          : "";
  const reset = () => {
    setMove(null);
    setPromotion(null);
  };
  return (
    <div className="lessonFrame">
      <TeachingBoard
        chess={chess}
        move={move}
        from={lesson.from}
        targets={promotion ? [] : targets}
        onMove={(m) =>
          m.promotion ? setPromotion(m.to) : setMove({ to: m.to })
        }
      >
        {promotion && (
          <div className="promote" dir="auto">
            <div className="card">
              <h3>{t("Promote pawn")}</h3>
              {["q", "r", "b", "n"].map((type) => (
                <button
                  key={type}
                  aria-label={t("Promote to {piece}", {
                    piece: t(names[type]),
                  })}
                  onClick={() => {
                    setMove({ to: promotion, promotion: type });
                    setPromotion(null);
                  }}
                >
                  <Piece color="w" type={type} />
                </button>
              ))}
              <button className="link" onClick={reset}>
                {t("Cancel")}
              </button>
            </div>
          </div>
        )}
      </TeachingBoard>
      <div className="lessonStatus">
        <span role="status">
          {move ? (
            <>
              {(!puzzle || chess.isCheckmate()) && <Check aria-hidden="true" />}
              <bdi dir="ltr">
                {lesson.from} → {move.to}
              </bdi>
              {outcome && " · " + outcome}
              {puzzle && !chess.isCheckmate() && (
                <button className="tryMate" onClick={reset}>
                  {t("Try again")}
                </button>
              )}
            </>
          ) : promotion ? (
            t("Promote pawn")
          ) : (
            t("Tap a marked square to move the highlighted piece.")
          )}
        </span>
        <button
          className="icon"
          title={t("Reset board")}
          aria-label={t("Reset board")}
          onClick={reset}
        >
          <RotateCcw />
        </button>
      </div>
    </div>
  );
}

function Lessons() {
  const { t } = useLanguage();
  const [index, choose] = useState(0);
  const lesson = lessons[index];
  return (
    <section className="homeWrap lessonGrid">
      <div className="lessonIntro">
        <h1>{t("Learn chess")}</h1>
        <p className="guideLead">
          {t(
            "White moves first. Take turns moving one piece. Win by trapping the enemy king in checkmate.",
          )}
        </p>
        <div
          className="pieceChoices"
          role="group"
          aria-label={t("Learn chess")}
        >
          {types.map((type, i) => (
            <button
              key={type}
              title={t(names[type])}
              aria-label={t(names[type])}
              aria-pressed={i === index}
              onClick={() => choose(i)}
            >
              <Piece type={type} color={i === index ? "w" : "b"} />
            </button>
          ))}
        </div>
        <div className="ruleChoices">
          {lessons.slice(6).map(({ title }, i) => (
            <button
              key={title}
              aria-pressed={index === i + 6}
              onClick={() => choose(i + 6)}
            >
              {t(title)}
            </button>
          ))}
        </div>
        <div className="lessonText" aria-live="polite">
          <h2>
            <span className="lessonName">{t(lesson.title)}</span>
            <small dir="ltr">
              {index + 1} / {lessons.length}
            </small>
          </h2>
          <p>{instructions(t)[index]}</p>
          {lesson.title === "Checkmate" && (
            <details className="mateHint">
              <summary>{t("Show solution")}</summary>
              <bdi dir="ltr">Qc7 → b7#</bdi>
            </details>
          )}
        </div>
      </div>
      <LessonBoard key={index} lesson={lesson} />
      <div className="lessonControls">
        {index > 0 && (
          <button
            className="outline"
            aria-label={t("Previous lesson")}
            onClick={() => choose(index - 1)}
          >
            <ChevronRight className="backArrow" />
          </button>
        )}
        {index + 1 < lessons.length ? (
          <button className="primary" onClick={() => choose(index + 1)}>
            {t("Next lesson")} <ChevronRight className="forwardArrow" />
          </button>
        ) : (
          <button className="primary" onClick={() => choose(0)}>
            <RotateCcw />
            {t("Learn chess")}
          </button>
        )}
      </div>
    </section>
  );
}

function Rules() {
  const { t } = useLanguage();
  return (
    <section id="rules" tabIndex={-1} className="ruleBand">
      <div className="homeWrap readingGrid">
        <div>
          <h2>{t("The rules")}</h2>
          <p>
            {t(
              "Start with a light square on your right. Each queen starts on her own color, with a row of pawns in front.",
            )}
          </p>
          <p>
            {t(
              "Capture by landing on an opposing piece. You cannot take your own pieces. Only the knight can jump during a normal move.",
            )}
          </p>
        </div>
        <dl className="guideList">
          <div>
            <dt>{t("In check")}</dt>
            <dd>
              {t(
                "Your king is under attack. Move it to safety, take the attacker or block the attack. You must end the check immediately.",
              )}
            </dd>
          </div>
          <div>
            <dt>{t("Checkmate")}</dt>
            <dd>
              {t(
                "If the king is in check and no legal move saves it, the game ends. The attacker wins.",
              )}
            </dd>
          </div>
          <div>
            <dt>{t("Stalemate")}</dt>
            <dd>
              {t(
                "If the player to move has no legal move but is not in check, the game is a draw.",
              )}
            </dd>
          </div>
          <div>
            <dt>{t("Draw")}</dt>
            <dd>
              {t(
                "Both players can agree to a draw. This site also draws automatically for insufficient material, a third occurrence of a position, or 50 moves by each side without a pawn move or capture.",
              )}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function Openings() {
  const { t } = useLanguage();
  const [selected, select] = useState(0);
  const [ply, jump] = useState(1);
  const opening = openings[selected];
  const moves = useMemo(() => openingMoves(opening), [opening]);
  const last = moves[ply - 1];
  const position = useMemo(() => new Chess(last?.after), [last]);
  const plans = [
    t(
      "Put a pawn in the center, develop your knight and aim the bishop at f7. Castling then moves your king to safety.",
    ),
    t(
      "Offer the c-pawn to draw Black’s d-pawn away from the center. If Black defends it with e6, bring both knights into play.",
    ),
    t(
      "Answer e4 with c5 to fight for d4 from the side. Trade your c-pawn for White’s central pawn, then attack e4 with your knight.",
    ),
    t(
      "Against d4, develop your knight and put the bishop on g7. Let White build a center, then challenge it with d6 and later e5.",
    ),
  ];
  return (
    <section
      id="openings"
      tabIndex={-1}
      className="homeWrap lessonGrid openingSection"
    >
      <div className="lessonIntro">
        <h1>{t("Common openings")}</h1>
        <p>
          {t(
            "Choose a line and step through the moves. These are examples. If your opponent plays differently, check what they threaten.",
          )}
        </p>
        <div className="openingChoices">
          {openings.map((item, i) => (
            <button
              key={item.title}
              onClick={() => {
                select(i);
                jump(item.color === "w" ? 1 : 2);
              }}
              aria-pressed={i === selected}
            >
              <span>
                <i
                  className={
                    "stone " + (item.color === "w" ? "white" : "black")
                  }
                />
                {t(item.color === "w" ? "white" : "black")}
              </span>
              {t(item.title)}
            </button>
          ))}
        </div>
        <p className="openingIdea" aria-live="polite">
          {plans[selected]}
        </p>
        <div className="moveSequence" dir="ltr">
          {moves.map((m, i) => (
            <button
              key={i}
              aria-pressed={i + 1 === ply}
              onClick={() => jump(i + 1)}
              title={m.from + " → " + m.to}
            >
              <span>
                {1 + Math.floor(i / 2)}
                {i % 2 ? "..." : "."}
              </span>
              {m.san}
            </button>
          ))}
        </div>
      </div>
      <div className="lessonFrame">
        <TeachingBoard
          chess={position}
          move={last}
          from={last?.from}
          flip={opening.color === "b"}
        />
        <div className="lessonStatus">
          <span role="status">
            {last ? (
              <>
                {t(names[last.piece])}{" "}
                <bdi dir="ltr">
                  {last.from} → {last.to}
                </bdi>
              </>
            ) : (
              t("White moves first")
            )}
          </span>
          <span dir="ltr">
            {ply} / {moves.length}
          </span>
        </div>
      </div>
      <div className="lessonControls">
        <button
          className="outline"
          aria-label={t("First position")}
          onClick={() => jump(0)}
          disabled={ply === 0}
        >
          <RotateCcw />
        </button>
        <button
          className="outline"
          aria-label={t("Previous move")}
          onClick={() => jump(ply - 1)}
          disabled={ply === 0}
        >
          <ChevronRight className="backArrow" />
        </button>
        {ply === moves.length ? (
          <button className="primary" onClick={() => jump(0)}>
            {t("Replay")}
            <RotateCcw />
          </button>
        ) : (
          <button className="primary" onClick={() => jump(ply + 1)}>
            {t("Next move")}
            <ChevronRight className="forwardArrow" />
          </button>
        )}
      </div>
    </section>
  );
}

function Competitions() {
  const { t } = useLanguage();
  const [players, count] = useState(4);
  const { count: groups, spots } = groupPlan(players);
  return (
    <section
      id="formats"
      tabIndex={-1}
      className="homeWrap readingGrid formatGuide"
    >
      <div>
        <Trophy aria-hidden="true" />
        <h1>{t("Tournament formats")}</h1>
        <p>
          {t(
            "Change the player count to compare schedules. The examples use the default settings.",
          )}
        </p>
        <label>
          {t("Players incl. you")}
          <select
            value={players}
            onChange={(e) => count(Number(e.target.value))}
          >
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i} value={i + 2}>
                {i + 2}
              </option>
            ))}
          </select>
        </label>
      </div>
      <dl className="guideList" aria-live="polite">
        {Object.entries(formats).map(([format, name]) => {
          const example = description(
            t,
            format,
            players,
            swissDefault(players),
            60,
          );
          let info = example;
          if (format === "groups")
            info =
              players < 8
                ? t("Group play needs at least 8 players.") +
                  " " +
                  t("Group winners and the best runners-up advance.")
                : t("{n} groups · {m} playoff seats", { n: groups, m: spots }) +
                  " · " +
                  t(
                    "Qualify: {n} group winners and {m} runners-up. Ties for second are ranked by points per game, then win rate, then lots.",
                    { n: groups, m: spots - groups },
                  );
          if (format === "groups")
            info +=
              " " +
              t(
                "Each group plays a round-robin. Qualifiers then play a knockout.",
              );
          if (format === "swiss")
            info =
              (players < 4
                ? t("Swiss needs at least four players.") +
                  " " +
                  t("Similar scores pair after each round. No repeats.")
                : example) +
              " " +
              t(
                "A bye earns a win’s points. The first tiebreak is Buchholz (BH), the sum of opponents’ points.",
              );
          if (format === "arena")
            info =
              example +
              " " +
              t(
                "Choose a live clock and a duration of 15 to 180 minutes. Rejoin the queue after each game.",
              );
          if (format === "knockout")
            info +=
              " " +
              t("A knockout bye sends you to the next stage without a game.") +
              " " +
              t("Players eliminated in the same knockout round share a place.");
          return (
            <div key={format}>
              <dt>{t(name)}</dt>
              <dd>{info}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
function Scoring() {
  const { t } = useLanguage();
  return (
    <section
      id="timing"
      tabIndex={-1}
      className="homeWrap readingGrid timingGuide"
    >
      <div>
        <Flag aria-hidden="true" />
        <h1>{t("Scoring")}</h1>
        <p>
          {t(
            "In points events the highest score wins. In a knockout, winning the final decides the champion.",
          )}
        </p>
        <dl className="scoreTypes">
          <dt>{t("Football · 3 / 1 / 0")}</dt>
          <dd>{t("Win 3 · Draw 1 · Loss 0.")}</dd>
          <dt>{t("Chess · 1 / ½ / 0")}</dt>
          <dd>{t("Win 1 · Draw ½ · Loss 0.")}</dd>
        </dl>
        <p>
          {t(
            "Ties then go to the most wins, followed by points in games between the tied players. If still tied, players share the rank.",
          )}
        </p>
      </div>
      <div>
        <Timer aria-hidden="true" />
        <h2>{t("Time control")}</h2>
        <p>
          {t(
            "The format sets the pairings. The clock sets the pace. In 3+2, each player gets three minutes and earns two seconds after each move.",
          )}
        </p>
        <dl className="speedList">
          {presets.map(([label, ...options]) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>
                {options.map(([key]) => (
                  <bdi key={key} dir="ltr">
                    {t(key)}
                  </bdi>
                ))}
              </dd>
            </div>
          ))}
          <div>
            <dt>{t("Custom")}</dt>
            <dd>{t("Choose 1–180 minutes and 0–120 seconds of increment.")}</dd>
          </div>
          <div>
            <dt>{t("Untimed")}</dt>
            <dd>{t("No clock. Play at your own pace.")}</dd>
          </div>
        </dl>
        <p>
          {t(
            "Daily clocks reset on each move. In timed games, running out of time loses unless your opponent cannot possibly checkmate.",
          )}
        </p>
      </div>
    </section>
  );
}

export function Learn({ page, practice }) {
  const { t } = useLanguage();
  const topics = [
    ["learn", t("Pieces & rules")],
    ["learn/openings", t("Openings")],
    ["learn/formats", t("Tournaments")],
    ["learn/timing", t("Scoring & clocks")],
  ];
  return (
    <article className="resources">
      <div
        className="homeWrap lessonJumps"
        role="navigation"
        aria-label={t("Learn chess")}
      >
        {topics.map(([id, label]) => (
          <a
            key={id}
            href={"#" + id}
            aria-current={page === id ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </div>
      {/* Retain lesson progress and the chosen group size across topic changes. */}
      <div hidden={page !== "learn"}>
        <Lessons />
        <Rules />
      </div>
      <div hidden={page !== "learn/openings"}>
        <Openings />
      </div>
      <div hidden={page !== "learn/formats"}>
        <Competitions />
      </div>
      <div hidden={page !== "learn/timing"}>
        <Scoring />
      </div>
      <div className="homeWrap guideEnd">
        <button className="primary" onClick={practice}>
          <Monitor />
          {t("Practice on this device")}
        </button>
        <a href="#guide">
          <BookOpen />
          {t("Site guide")}
        </a>
      </div>
    </article>
  );
}
