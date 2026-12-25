import React, { useEffect, useRef, useState } from "react";
import { Trophy, X } from "lucide-react";
import { winner } from "./competition";
import { gameFeedback } from "./feedback";
import { useLanguage } from "./Language";
import { launchFireworks } from "./fireworks";
import "./effects.css";

export function MatchEffects({ league, me, board, champion, sounds }) {
  const prior = useRef();
  const [victory, setVictory] = useState(null);
  useEffect(() => {
    const current = { league, me, board, champion };
    const event = gameFeedback(prior.current, current);
    prior.current = current;
    if (!event || document.hidden) return;
    if (sounds.enabled) sounds.play(event.cue);
    if (event.victory) setVictory(event);
  }, [league, me, board, champion, sounds]);
  useEffect(() => {
    if (!victory) return;
    const dismiss = () => setVictory(null);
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
  }, [victory]);
  if (!victory) return null;
  return (
    <Celebration
      event={victory}
      champion={champion}
      league={league}
      me={me}
      dismiss={() => setVictory(null)}
    />
  );
}

function Celebration({ event, champion, league, me, dismiss }) {
  const { t } = useLanguage();
  const canvas = useRef();
  const title = event.victory === "champion";
  const game = event.game;
  const name = league.players.find(
    (p) => p.id === (title ? me : winner(game)),
  )?.name;
  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!window.CanvasRenderingContext2D || motion?.matches) return;
    const stop = launchFireworks(canvas.current);
    motion?.addEventListener?.("change", stop);
    return () => {
      motion?.removeEventListener?.("change", stop);
      stop();
    };
  }, [event]);
  return (
    <div className="celebration">
      <canvas aria-hidden="true" ref={canvas} />
      <div className="winBanner">
        <span className="winMedal">
          <Trophy aria-hidden="true" />
        </span>
        <div role="status" aria-live="polite">
          <strong>
            {title
              ? t(champion)
              : me
                ? t("You won!")
                : t("{name} wins", { name })}
          </strong>
          <div className="winDetails">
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
