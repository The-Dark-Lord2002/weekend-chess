import React, { memo, useId } from "react";
import { useLanguage } from "./Language";
import { cupFor } from "./awardRules";

const metals = {
  gold: ["#6e3803", "#ca7809", "#ffcb41", "#ffed8b", "#fffde6"],
  silver: ["#394965", "#718398", "#c5d5e8", "#eff8ff", "#ffffff"],
  bronze: ["#58270d", "#a95423", "#df8b45", "#ffc889", "#fff0ce"],
  copper: ["#61211e", "#a14435", "#dc7654", "#ffa689", "#ffe4c5"],
  iron: ["#17242b", "#374752", "#697a82", "#9dabb1", "#f0fafc"],
};

export function cupName(t, rank) {
  return {
    gold: t("Gold cup"),
    silver: t("Silver cup"),
    bronze: t("Bronze cup"),
    copper: t("Copper cup"),
    iron: t("Iron cup"),
  }[cupFor(rank)];
}

export const Cup = memo(function Cup({ rank, decorative = false }) {
  const { t } = useLanguage();
  const id = useId();
  const metal = cupFor(rank);
  const [ink, shade, base, light, flash] = metals[metal];
  const finish = "url(#" + id + ")";
  const rim = "url(#" + id + "-rim)";
  const label = decorative ? undefined : cupName(t, rank);
  return (
    <svg
      viewBox="0 0 160 156"
      className={"wcCup " + metal}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative}
      aria-label={label}
    >
      {label && <title>{label}</title>}
      <defs>
        <linearGradient id={id}>
          {[
            [0, ink],
            [0.09, shade],
            [0.21, light],
            [0.28, flash],
            [0.39, light],
            [0.61, base],
            [0.77, shade],
            [0.9, base],
            [1, light],
          ].map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={id + "-rim"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={flash} />
          <stop offset=".42" stopColor={light} />
          <stop offset=".5" stopColor={base} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
      </defs>
      {/* Scroll handles */}
      {[false, true].map((flip) => (
        <g
          key={String(flip)}
          transform={flip ? "translate(160) scale(-1 1)" : undefined}
        >
          <path
            d="M37 24C4 8 3 35 17 51Q32 69 57 76"
            fill="none"
            stroke={shade}
            strokeWidth="9"
          />
          <path
            d="M37 23C4 7 3 34 17 50Q32 68 57 75"
            fill="none"
            stroke={finish}
            strokeWidth="7"
          />
          <path
            d="M35 21C4 7 7 36 21 51Q33 65 54 71"
            fill="none"
            stroke={light}
            strokeWidth="1.7"
          />
          <circle cx="19" cy="50" r="5" fill={rim} />
        </g>
      ))}
      {/* Stem and plinth */}
      <path
        d="M66 85H94C80 109 88 117 105 121L105 126H55V121C72 117 80 109 66 85Z"
        fill={finish}
        stroke={shade}
      />
      <rect x="68" y="95" width="24" height="7" rx="3" fill={rim} />
      <path d="M49 126H111L117 146H43Z" fill="#132927" stroke={ink} />
      <path d="M50 128H74L63 144H45Z" fill="#314443" />
      <rect x="47" y="123" width="66" height="5" rx="2" fill={rim} />
      <rect x="61" y="132" width="38" height="9" rx="2" fill={finish} />
      <rect x="40" y="144" width="80" height="6" rx="2" fill={rim} />
      {/* Hammered bowl with a chess king in relief */}
      <path
        d="M32 13H128Q124 78 90 91Q80 97 70 91Q36 78 32 13"
        fill={finish}
        stroke={light}
        strokeWidth="1.6"
      />
      <path d="M35 21H125L124 28Q76 22 36 32Z" fill={ink} opacity=".35" />
      <path d="M43 26Q47 67 70 85Q54 64 54 26Z" fill={flash} opacity=".56" />
      <path d="M120 32Q114 72 89 87Q105 76 109 46Z" fill={ink} opacity=".23" />
      <rect
        x="28"
        y="9"
        width="104"
        height="13"
        rx="6"
        fill={rim}
        stroke={light}
      />
      <path
        d="M34 12H114"
        stroke={flash}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle
        cx="80"
        cy="54"
        r="21"
        fill={shade}
        stroke={light}
        strokeWidth="2"
      />
      <circle cx="80" cy="54" r="18" fill={ink} opacity=".26" />
      <path
        d="M78 39H82V43H86V46H82V49C95 44 95 54 87 61H73C65 54 65 44 78 49V46H74V43H78ZM73 63H87L89 67H71Z"
        fill={rim}
        stroke={light}
        strokeWidth=".7"
      />
      <rect x="64" y="89" width="32" height="7" rx="3.5" fill={rim} />
      <path
        d="M51 0Q52 12 64 13Q52 14 51 26Q50 14 38 13Q50 12 51 0"
        fill="#fff"
      />
    </svg>
  );
});
