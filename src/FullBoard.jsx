import React, { useEffect, useRef, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import { useLanguage } from "./Language";

// Use a viewport-sized board even on devices without the Fullscreen API.
// Keep the original React board mounted so clocks, moves and promotion survive.
export function useFullBoard() {
  const [expanded, setExpanded] = useState(false);
  const play = useRef(null);
  const native = useRef(false);
  const trigger = useRef(null);
  const { t } = useLanguage();
  function exit() {
    setExpanded(false);
    if (native.current && document.fullscreenElement === play.current)
      document.exitFullscreen?.().catch(() => {});
  }
  function enter() {
    setExpanded(true);
    const el = play.current;
    if (
      !el.requestFullscreen ||
      document.fullscreenElement ||
      document.fullscreenEnabled === false
    )
      return;
    try {
      el.requestFullscreen()
        .then(() => {
          native.current = true;
        })
        .catch(() => {});
    } catch {
      /* Embedded views may only support the viewport layout. */
    }
  }
  useEffect(() => {
    if (!expanded) return;
    const node = play.current;
    const onChange = () => {
      if (document.fullscreenElement === node) native.current = true;
      else if (native.current) setExpanded(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) exit();
    };
    const hidden = [];
    for (
      let current = node;
      current && current !== document.body;
      current = current.parentElement
    ) {
      for (const el of current.parentElement.children) {
        if (
          el !== current &&
          !el.inert &&
          !el.matches("dialog, .toast, script")
        ) {
          hidden.push(el);
          el.inert = true;
        }
      }
    }
    document.documentElement.classList.add("boardOnly");
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("boardOnly");
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
      for (const el of hidden) el.inert = false;
      native.current = false;
      trigger.current?.focus({ preventScroll: true });
    };
  }, [expanded]);
  const label = expanded ? t("Exit full screen") : t("Full screen");
  return {
    expanded,
    play,
    button: (
      <button
        className="icon expandBoard"
        title={label}
        aria-label={label}
        aria-pressed={expanded}
        ref={trigger}
        onClick={expanded ? exit : enter}
      >
        {expanded ? <Minimize /> : <Maximize />}
      </button>
    ),
  };
}
