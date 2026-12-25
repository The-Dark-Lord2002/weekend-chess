import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useAppearance } from "./Appearance";
import { winner } from "./competition";
import { direction } from "./i18n.js";
import { gameFeedback } from "./feedback";
import { useLanguage } from "./Language";
import { launchFireworks } from "./fireworks";
import { ResultCrest } from "./ResultCrest";
import "./effects.css";

// Sound follows the player's results across tabs. The animation belongs to
// the finished board only and is discarded when switching games or pages.
export function useMatchEffects({ league, me, board, champion, sounds }) {
  const prior = useRef();
  const [result, setResult] = useState(null);
  const room = league?.code;
  useEffect(() => {
    setResult(null);
  }, [room, board, me]);
  useEffect(() => {
    const current = league ? { league, me, board, champion } : null;
    const event = current && gameFeedback(prior.current, current);
    prior.current = current;
    if (!event || document.hidden) return;
    if (sounds.enabled) sounds.play(event.cue);
    if (!event.outcome || !board || !league.games[board - 1]?.result) return;
    if (event.outcome !== "champion" && event.game.id !== board) return;
    setResult({ ...event, room, board, champion });
  }, [league, room, me, board, champion, sounds]);
  useEffect(() => {
    if (!result) return;
    const dismiss = () => setResult(null);
    const timer = setTimeout(dismiss, 4400);
    window.addEventListener("keydown", dismiss);
    document.addEventListener("visibilitychange", dismiss);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
      document.removeEventListener("visibilitychange", dismiss);
    };
  }, [result]);
  if (!result || result.room !== room || result.board !== board) return null;
  return { ...result, dismiss: () => setResult(null) };
}

export function Fireworks() {
  const canvas = useRef();
  const { animate } = useAppearance();
  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!animate || !window.CanvasRenderingContext2D || motion?.matches) return;
    const stop = launchFireworks(canvas.current);
    motion?.addEventListener?.("change", stop);
    return () => {
      motion?.removeEventListener?.("change", stop);
      stop();
    };
  }, [animate]);
  return animate && <canvas aria-hidden="true" ref={canvas} />;
}

export function ResultNotice({ result, league, me }) {
  const { t, language } = useLanguage();
  const { outcome, game, champion, dismiss } = result;
  const title = outcome === "champion";
  const lost = outcome === "loss";
  const name = league.players.find(
    (p) => p.id === (title ? me : winner(game)),
  )?.name;

  return (
    <div
      className={lost ? "matchNotice defeat" : "matchNotice celebration"}
      dir={direction(language)}
    >
      {!lost && <Fireworks />}
      <div
        role="status"
        aria-live="polite"
        className={lost ? "resultBanner lossBanner" : "resultBanner winBanner"}
      >
        <div className="resultSign">
          <ResultCrest lost={lost} />
          <strong>{lost ? t("Defeat") : t("Victory")}</strong>
        </div>
        <div className="resultDetails">
          {title ? (
            <>
              {t(champion)} · <bdi>{name}</bdi>
            </>
          ) : (
            <>
              {!me && (
                <>
                  <bdi>{t("{name} wins", { name })}</bdi> ·{" "}
                </>
              )}
              {t(game.reason)} · <bdi dir="ltr">{game.result}</bdi>
            </>
          )}
        </div>
      </div>
      <button
        className="dismissResult"
        aria-label={t("Close")}
        onClick={dismiss}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
