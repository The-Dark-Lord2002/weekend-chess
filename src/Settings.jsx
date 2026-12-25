import React from "react";
import {
  Monitor,
  Moon,
  Sun,
  Settings as Gear,
  Volume2,
  Sparkles,
  Check,
} from "lucide-react";
import { Piece } from "./art";
import { boards, pieces, themes } from "./preferences";
import { useAppearance } from "./Appearance";
import { useLanguage } from "./Language";

export function SettingsButton({ show }) {
  const { t } = useLanguage();
  return (
    <button
      className="settingsButton"
      title={t("Settings")}
      aria-label={t("Settings")}
      onClick={() => show("Settings")}
    >
      <Gear />
    </button>
  );
}
function Toggle({ on, toggle, label, icon: Icon }) {
  return (
    <button
      type="button"
      className="optionSwitch"
      role="switch"
      aria-checked={on}
      onClick={toggle}
    >
      <Icon />
      {label}
      <span aria-hidden="true" />
    </button>
  );
}
export function Settings({ sounds }) {
  const { t } = useLanguage();
  const { theme, board, style, animate, change } = useAppearance();
  const labels = {
    auto: t("Automatic"),
    light: t("Light"),
    dark: t("Dark"),
    green: t("Classic Green"),
    ocean: t("Ocean Blue"),
    walnut: t("Wooden Walnut"),
    midnight: t("Midnight"),
    purple: t("Royal Purple"),
    gray: t("Minimal Gray"),
    classic: t("Classic"),
    modern: t("Modern"),
    minimal: t("Minimalist"),
    traditional: t("Traditional"),
  };
  return (
    <div className="settingsPanel">
      <fieldset>
        <legend>{t("Appearance")}</legend>
        <div className="themeOptions">
          {themes.map((id, i) => {
            const Icon = [Monitor, Sun, Moon][i];
            return (
              <button
                key={id}
                aria-pressed={theme === id}
                onClick={() => change({ theme: id })}
              >
                <Icon />
                {labels[id]}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="setPreview" dir="ltr" aria-hidden="true">
        {["b", "w"].flatMap((color, row) =>
          ["r", "n", "b", "q", "k", "p"].map((type, i) => (
            <div
              className={"sq" + ((row + i) % 2 ? " dark" : "")}
              key={color + type}
            >
              <Piece type={type} color={color} />
            </div>
          )),
        )}
      </div>
      <fieldset>
        <legend>{t("Board color")}</legend>
        <div className="boardOptions">
          {Object.entries(boards).map(([id, [pale, deep]]) => (
            <button
              key={id}
              aria-pressed={board === id}
              onClick={() => change({ board: id })}
            >
              <span
                style={{
                  background:
                    "conic-gradient(" +
                    deep +
                    " 25%," +
                    pale +
                    " 0 50%," +
                    deep +
                    " 0 75%," +
                    pale +
                    " 0)",
                }}
              >
                {board === id && <Check />}
              </span>
              {labels[id]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("Piece style")}</legend>
        <div className="pieceOptions">
          {pieces.map((id) => (
            <button
              key={id}
              aria-pressed={style === id}
              onClick={() => change({ style: id })}
            >
              <Piece type="n" color="w" variant={id} />
              {labels[id]}
            </button>
          ))}
        </div>
      </fieldset>
      <Toggle
        on={sounds.enabled}
        toggle={sounds.toggle}
        label={t("Game sounds")}
        icon={Volume2}
      />
      <Toggle
        on={animate}
        toggle={() => change({ animate: !animate })}
        label={t("Animations")}
        icon={Sparkles}
      />
      <p>
        {t("Saved on this device")} · <bdi>Weekend Chess v1.0</bdi>
      </p>
    </div>
  );
}
