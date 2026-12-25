import { useEffect, useRef, useState } from "react";
import { cues } from "./feedback.js";

const key = "wc2:sound";

function makePlayer() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const context = new Audio({ latencyHint: "interactive" });
  const samples = new Map();
  async function load(name) {
    const response = await fetch("./sounds/" + name + ".wav");
    if (!response.ok) return;
    return context.decodeAudioData(await response.arrayBuffer());
  }
  // Preload once. A slow or unavailable result sound shouldn't delay a move.
  for (const [name] of Object.values(cues).flat()) {
    if (!samples.has(name))
      samples.set(
        name,
        load(name).catch(() => null),
      );
  }
  let serial = 0;
  return {
    unlock() {
      if (context.state !== "running") context.resume().catch(() => {});
    },
    close() {
      serial++;
      context.close().catch(() => {});
    },
    async play(cue) {
      const request = ++serial;
      const start = performance.now();
      const hits = cues[cue];
      const buffers = await Promise.all(
        hits.map(([name]) => samples.get(name)),
      );
      if (
        context.state !== "running" ||
        request !== serial ||
        document.hidden ||
        performance.now() - start > 450
      )
        return;
      const now = context.currentTime;
      for (const [index, buffer] of buffers.entries()) {
        if (!buffer) continue;
        const [, delay, rate, volume] = hits[index];
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(context.destination);
        source.start(now + delay);
      }
    },
  };
}

export function useSounds(active) {
  const [enabled, setEnabled] = useState(
    () => localStorage.getItem(key) !== "off",
  );
  const player = useRef();
  // Browsers require a real user gesture to start Web Audio. Unlock before
  // sending the move, so a delayed server confirmation can still play it.
  function unlock() {
    try {
      player.current ??= makePlayer();
      player.current?.unlock();
    } catch {
      /* Audio may be disabled by the browser. */
    }
  }
  useEffect(() => {
    if (!enabled || !active) return;
    const gestures = ["pointerdown", "pointerup", "keydown", "click"];
    for (const event of gestures) window.addEventListener(event, unlock, true);
    return () => {
      for (const event of gestures)
        window.removeEventListener(event, unlock, true);
      player.current?.close();
      player.current = undefined;
    };
  }, [active, enabled]);
  function toggle() {
    if (!enabled) unlock();
    localStorage.setItem(key, enabled ? "off" : "on");
    setEnabled(!enabled);
  }
  return {
    enabled,
    toggle,
    unlock,
    play: (cue) => player.current?.play(cue).catch(() => {}),
  };
}
