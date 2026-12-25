import React, { useEffect, useRef, useState } from "react";
import { Piece } from "./art";
import { Trophy, X } from "lucide-react";
import { winner } from "./competition";
import { gameFeedback } from "./feedback";
import { useLanguage } from "./Language";
import { launchFireworks } from "./fireworks";
import "./effects.css";

export function MatchEffects({ league, me, board, champion, sounds }) {
  const prior = useRef();
  const [result, setResult] = useState(null);
  useEffect(() => {
    const current = { league, me, board, champion };
    const event = gameFeedback(prior.current, current);
    prior.current = current;
    if (!event || document.hidden) return;
    if (sounds.enabled) sounds.play(event.cue);
    if (event.outcome) setResult(event);
  }, [league, me, board, champion, sounds]);
  useEffect(() => {
    if (!result) return;
    const dismiss = () => setResult(null);
    const timer = setTimeout(dismiss, 3900);
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", dismiss);
    document.addEventListener("visibilitychange", dismiss);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", dismiss);
      document.removeEventListener("visibilitychange", dismiss);
    };
  }, [result]);
  if (!result) return null;
  return (
    <ResultNotice
      event={result}
      champion={champion}
      league={league}
      me={me}
      dismiss={() => setResult(null)}
    />
  );
}

function ResultNotice({ event, champion, league, me, dismiss }) {
  const { t } = useLanguage();
  const canvas = useRef();
  const title = event.outcome === "champion";
  const lost = event.outcome === "loss";
  const game = event.game;
  const name = league.players.find(
    (p) => p.id === (title ? me : winner(game)),
  )?.name;
  useEffect(() => {
    if (lost) return;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!window.CanvasRenderingContext2D || motion?.matches) return;
    const stop = launchFireworks(canvas.current);
    motion?.addEventListener?.("change", stop);
    return () => {
      motion?.removeEventListener?.("change", stop);
      stop();
    };
  }, [event, lost]);
  let heading;
  if (title) heading = t(champion);
  else if (lost) heading = t("You lost");
  else if (me) heading = t("You won!");
  else heading = t("{name} wins", { name });

  return (
    <div className={lost ? "matchNotice" : "matchNotice celebration"}>
      {!lost && <canvas aria-hidden="true" ref={canvas} />}
      <div
        className={lost ? "resultBanner lossBanner" : "resultBanner winBanner"}
      >
        <span className="resultMedal">
          {lost ? (
            <Piece type="k" color={game.white === me ? "w" : "b"} />
          ) : (
            <Trophy aria-hidden="true" />
          )}
        </span>
        <div role="status" aria-live="polite">
          <strong>{heading}</strong>
          <div className="resultDetails">
            {title ? (
              <bdi>{name}</bdi>
            ) : (
              <>
                {t(game.reason)} · <bdi dir="ltr">{game.result}</bdi>
              </>
            )}
          </div>
        </div>
        <button aria-label={t("Close")} onClick={dismiss}>
          <X />
        </button>
      </div>
    </div>
  );
}
