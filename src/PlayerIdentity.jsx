import React, { useRef, useState } from "react";
import { Check, Pencil } from "lucide-react";
import { Avatar } from "./art";
import { avatars } from "./avatars";
import { useLanguage } from "./Language";

export function PlayerIdentity({ previous }) {
  const { t } = useLanguage();
  const [selected, select] = useState(() =>
    avatars.includes(previous)
      ? previous
      : avatars[Math.floor(Math.random() * avatars.length)],
  );
  const [open, toggle] = useState(false);
  const trigger = useRef(null);
  const names = {
    peach: t("Peach portrait"),
    mint: t("Mint portrait"),
    blue: t("Blue portrait"),
    rose: t("Rose portrait"),
    lilac: t("Lilac portrait"),
    gold: t("Gold portrait"),
    fox: t("Fox"),
    panda: t("Panda"),
    owl: t("Owl"),
    cat: t("Cat"),
    bear: t("Bear"),
    rabbit: t("Rabbit"),
  };
  function close() {
    toggle(false);
    trigger.current.focus({ preventScroll: true });
  }
  return (
    <div
      className="identity"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className="identityRow">
        <label>
          {t("Your display name")}
          <input
            required
            autoComplete="nickname"
            name="name"
            dir="auto"
            maxLength={22}
            placeholder={t("Your name")}
          />
        </label>
        <input type="hidden" name="avatar" value={selected} />
        <button
          type="button"
          className="avatarTrigger"
          ref={trigger}
          aria-expanded={open}
          aria-controls="avatarOptions"
          aria-label={t("Choose avatar") + ", " + names[selected]}
          onClick={() => toggle(!open)}
        >
          {t("Avatar")}
          <span>
            <Avatar id={selected} />
            <Pencil aria-hidden="true" />
          </span>
        </button>
      </div>
      <div
        id="avatarOptions"
        role="group"
        aria-label={t("Choose avatar")}
        hidden={!open}
      >
        {avatars.map((id) => (
          <button
            key={id}
            type="button"
            title={names[id]}
            aria-label={names[id]}
            aria-pressed={selected === id}
            onClick={() => {
              select(id);
              close();
            }}
          >
            <Avatar id={id} />
            {selected === id && <Check aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
