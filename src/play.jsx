import { useLanguage } from "./Language";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Flag,
  Handshake,
  History,
  RotateCcw,
  Swords,
} from "lucide-react";
import { useFullBoard } from "./FullBoard";
import { Piece } from "./art";
import { ResultNotice } from "./MatchEffects";
import { Clock, MatchStatus, useTime } from "./Tournament";
import { Chess } from "chess.js";
import { boardHistory, previewMove } from "./live";

const names = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
};
function Tool({ label, icon: Icon, onClick, disabled }) {
  return (
    <button
      title={label}
      aria-label={label}
      className="icon"
      disabled={disabled}
      onClick={onClick}
    >
      <Icon />
    </button>
  );
}
export function Play({
  league,
  game,
  result,
  me,
  avatar,
  who,
  isDemo,
  act,
  show,
  blocked,
  standings,
  duel,
  next,
}) {
  const { t } = useLanguage();
  const full = useFullBoard();
  // A move appears locally while the server is deciding it. Only a
  // confirmed position can affect a score, sound or end-of-game notice.
  const [preview, setPreview] = useState(null);
  const g =
    preview && !game.result && game.moves.length + 1 === preview.moves.length
      ? preview
      : game;
  const [flip, setFlip] = useState(g.black === me),
    [selected, select] = useState(null);
  const [promotion, promote] = useState(null),
    [at, setAt] = useState(null);
  const count = g.moves.length,
    ply = at === null ? count : Math.min(count, at);
  const cache = useRef([]);
  const history = useMemo(
    () => boardHistory(g.moves, cache.current),
    [g.moves],
  );
  useEffect(() => {
    cache.current = history;
  }, [history]);
  const last = history[ply - 1];
  const chess = useMemo(() => new Chess(last?.after), [last]);
  const notice = g.result && ply === count ? result : null;
  const side = chess.turn() === "w" ? "white" : "black",
    mine = isDemo || [g.white, g.black].includes(me);
  const timed = !!league.control;
  const now = useTime(timed && !g.result && !!(g.clock || g.ready), 200);
  const started = !timed || (g.clock && now >= g.clock.since);
  const canPlay =
    started &&
    !blocked &&
    !preview &&
    !g.result &&
    ply === count &&
    (isDemo || g[side] === me);
  const targets = useMemo(
    () => (selected ? chess.moves({ square: selected, verbose: true }) : []),
    [chess, selected],
  );
  const moveList = useRef();
  useEffect(() => {
    select(null);
    promote(null);
    setAt(null);
  }, [count, g.result]);
  useEffect(() => {
    const list = moveList.current;
    if (!list) return;
    const row = list.children[Math.max(0, Math.ceil(ply / 2) - 1)];
    if (row)
      list.scrollTop = row.offsetTop + row.clientHeight - list.clientHeight / 2;
  }, [ply]);
  function jump(pos) {
    result?.dismiss();
    select(null);
    promote(null);
    setAt(pos === count ? null : pos);
  }
  async function submit(m) {
    if (!m || !canPlay) return;
    if (!isDemo) setPreview(previewMove(game, m, league.control, now));
    try {
      await act({
        type: "move",
        from: m.from,
        to: m.to,
        promotion: m.promotion,
      });
    } finally {
      if (!isDemo) setPreview(null);
    }
  }
  function move(from, to) {
    if (!canPlay || !from) return;
    const legal = targets.filter((m) => m.from === from && m.to === to);
    if (!legal.length) return;
    select(null);
    if (legal[0].promotion) promote(legal);
    else submit(legal[0]);
  }
  function tap(sq, piece) {
    if (!canPlay) return;
    if (piece?.color === chess.turn()) select(selected === sq ? null : sq);
    else if (targets.some((t) => t.to === sq)) move(selected, sq);
    else select(null);
  }
  function player(color) {
    const id = g[color],
      turn = !g.result && started && side === color;
    return (
      <div className={"player row" + (timed ? " timed" : "")}>
        <div className="line">
          {avatar(id)}
          <b>
            {who(id).name}
            {id === me ? " " + t("(you)") : ""}
          </b>
          <span className="color">
            <i className={"stone " + color} />
            {t(color)}
          </span>
        </div>
        {turn && (
          <span className="turn">
            <i />
            {chess.inCheck()
              ? t("In check")
              : ply < count
                ? t("Review")
                : id === me
                  ? t("Your turn")
                  : t("To move")}
          </span>
        )}
        {timed && !g.result && (
          <Clock g={g} control={league.control} now={now} color={color} />
        )}
        {g.result && !g.void && (
          <b>
            {g.result === "½–½"
              ? "½"
              : (g.result === "1–0") === (color === "white")
                ? "1"
                : "0"}
          </b>
        )}
        {color === (flip ? "white" : "black") && full.button}
      </div>
    );
  }
  return (
    <div
      ref={full.play}
      className={full.expanded ? "play expandedBoard" : "play"}
    >
      <section className="card boardCard">
        {player(flip ? "white" : "black")}
        <div
          dir="ltr"
          className={notice?.outcome === "loss" ? "board lostBoard" : "board"}
          aria-label={t("Chessboard")}
        >
          {Array.from({ length: 64 }, (_, i) => {
            const n = flip ? 63 - i : i,
              file = "abcdefgh"[n % 8],
              rank = 8 - Math.floor(n / 8),
              sq = file + rank;
            const p = chess.get(sq),
              target = targets.some((t) => t.to === sq);
            const dark = ((n % 8) + Math.floor(n / 8)) % 2;
            return (
              <button
                key={sq}
                data-square={sq}
                aria-label={
                  p
                    ? sq +
                      " " +
                      t("{color} {piece}", {
                        color: t(p.color === "w" ? "white" : "black"),
                        piece: t(names[p.type]),
                      })
                    : sq
                }
                className={[
                  "sq",
                  dark ? "dark" : "",
                  last?.from === sq || last?.to === sq ? "recent" : "",
                  selected === sq ? "picked" : "",
                  notice?.outcome === "loss" &&
                  p?.type === "k" &&
                  g[p.color === "w" ? "white" : "black"] === me
                    ? "ownKing"
                    : "",
                  target ? (p ? "capture" : "target") : "",
                  p?.type === "k" && p.color === chess.turn() && chess.inCheck()
                    ? "check"
                    : "",
                ].join(" ")}
                draggable={canPlay && p?.color === chess.turn()}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", sq);
                  select(sq);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = e.dataTransfer.getData("text/plain");
                  if (from === selected) move(from, sq);
                }}
                onClick={() => tap(sq, p)}
              >
                {i % 8 === 0 && <small className="rank">{rank}</small>}
                {i >= 56 && <small className="file">{file}</small>}
                {p && <Piece type={p.type} color={p.color} />}
              </button>
            );
          })}
          {notice && <ResultNotice result={notice} me={me} league={league} />}
          {promotion && (
            <div className="promote">
              <div className="card">
                <h3>{t("Promote pawn")}</h3>
                {["q", "r", "b", "n"].map((type) => (
                  <button
                    key={type}
                    aria-label={t("Promote to {piece}", {
                      piece: t(names[type]),
                    })}
                    onClick={() => {
                      submit(promotion.find((m) => m.promotion === type));
                      promote(null);
                    }}
                  >
                    <Piece type={type} color={chess.turn()} />
                  </button>
                ))}
                <button className="link" onClick={() => promote(null)}>
                  {t("Cancel")}
                </button>
              </div>
            </div>
          )}
        </div>
        {player(flip ? "black" : "white")}
        <MatchStatus
          l={league}
          g={g}
          me={me}
          act={act}
          blocked={blocked}
          now={now}
        />
      </section>
      <aside>
        <section className="card moves">
          <div className="row cardHead">
            <h3>
              <History />
              {t("Move history")}
            </h3>
            <div className="line">
              {isDemo && (
                <Tool
                  label={t("Reset board")}
                  icon={RotateCcw}
                  onClick={() => show("Reset board")}
                />
              )}
              <Tool
                label={t("Flip board")}
                icon={ArrowDownUp}
                onClick={() => setFlip(!flip)}
              />
            </div>
          </div>
          <div className="list" ref={moveList}>
            {!count && (
              <div className="empty">
                <Swords />
                {t("White moves first")}
              </div>
            )}
            {Array.from({ length: Math.ceil(count / 2) }, (_, i) => (
              <div dir="ltr" className="notation" key={i}>
                <span>{i + 1}.</span>
                {history.slice(2 * i, 2 * i + 2).map((m, j) => {
                  const pos = 2 * i + j + 1;
                  return (
                    <button
                      className={ply === pos ? "current" : ""}
                      key={pos}
                      onClick={() => jump(pos)}
                    >
                      {m.piece !== "p" && (
                        <Piece color={m.color} type={m.piece} />
                      )}
                      {m.piece === "p" || m.san.startsWith("O")
                        ? m.san
                        : m.san.slice(1)}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div dir="ltr" className="controls">
            <Tool
              label={t("First position")}
              icon={ChevronFirst}
              onClick={() => jump(0)}
              disabled={!ply}
            />
            <Tool
              label={t("Previous move")}
              icon={ChevronLeft}
              onClick={() => jump(ply - 1)}
              disabled={!ply}
            />
            <Tool
              label={t("Next move")}
              icon={ChevronRight}
              onClick={() => jump(ply + 1)}
              disabled={ply === count}
            />
            <Tool
              label={t("Latest position")}
              icon={ChevronLast}
              onClick={() => jump(count)}
              disabled={ply === count}
            />
          </div>
          <div className="gameActions">
            {ply < count ? (
              <button className="primary" onClick={() => jump(count)}>
                {t("Return to latest position")}
              </button>
            ) : g.result ? (
              <div className="end">
                <b>
                  <bdi dir="ltr">{g.result}</bdi> · {t(g.reason)}
                </b>
                <button className="link" onClick={next}>
                  {duel ? t("History") : t("Match map")} <ChevronRight />
                </button>
              </div>
            ) : !mine ? (
              <span>{t("Watching this game")}</span>
            ) : !started ? (
              <span className="muted">
                {g.clock ? t("Get ready…") : t("Check in below the board")}
              </span>
            ) : g.offer && g.offer !== me ? (
              <>
                <button
                  disabled={blocked}
                  className="primary"
                  onClick={() => act({ type: "accept" })}
                >
                  {t("Accept draw")}
                </button>
                <button
                  className="outline"
                  disabled={blocked}
                  onClick={() => act({ type: "decline" })}
                >
                  {t("Decline")}
                </button>
              </>
            ) : (
              <>
                <button
                  className="outline"
                  disabled={blocked || !!g.offer}
                  onClick={() =>
                    isDemo ? show("Agree to draw") : act({ type: "offer" })
                  }
                >
                  <Handshake />
                  {g.offer
                    ? t("Draw offered")
                    : isDemo
                      ? t("Draw")
                      : t("Offer draw")}
                </button>
                <button
                  className="outline resign"
                  disabled={blocked}
                  onClick={() => show("Resign game")}
                >
                  <Flag />
                  {t("Resign")}
                </button>
              </>
            )}
          </div>
        </section>
        {standings}
      </aside>
    </div>
  );
}
