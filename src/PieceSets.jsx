import React from "react";

// Each set uses the same viewBox as the original pieces. Body and inlay
// paths stay legible in small move-history icons and on the full board.
const sets = {
  modern: {
    p: ["M18 45L26 30A11 11 0 1 1 38 30L46 45Z", "M25 33H39"],
    n: [
      "M11 45L31 27L18 33L8 27L22 14L21 6L34 11L48 17L54 45Z",
      "M35 14L43 23L45 37M21 21H24",
    ],
    b: ["M14 45L24 35L18 25L32 5L46 25L40 35L50 45Z", "M39 16L30 28M24 35H40"],
    r: [
      "M18 45V31L11 25V9H21V17H27V9H37V17H43V9H53V25L46 31V45Z",
      "M13 25H51M19 32H45",
    ],
    q: ["M18 45L8 12L24 23L32 5L40 23L56 12L46 45Z", "M17 37H47M25 30H39"],
    k: [
      "M17 45L10 24L21 17L29 21V15H24V9H29V4H35V9H40V15H35V21L43 17L54 24L47 45Z",
      "M21 25L32 32L43 25M17 38H47",
    ],
  },
  minimal: {
    p: ["M19 49L28 30A10 10 0 1 1 36 30L45 49Z"],
    n: ["M14 49L31 28L15 34L10 28L23 14L23 8Q50 9 50 49Z", "M23 20H25"],
    b: ["M16 49L26 35Q10 25 32 6Q54 25 38 35L48 49Z", "M40 16L31 26"],
    r: ["M19 49V29L14 25V11H22V18H28V11H36V18H42V11H50V25L45 29V49Z"],
    q: ["M18 49L10 14L24 27L32 8L40 27L54 14L46 49Z", "M22 39H42"],
    k: ["M18 49L13 24Q22 18 32 24Q42 18 51 24L46 49Z", "M32 30V39M27 34H37"],
  },
  traditional: {
    p: [
      "M17 49Q26 42 26 31L23 28V25Q13 8 32 7Q51 8 41 25V28L38 31Q38 42 47 49Z",
      "M23 26H41M25 31H39M27 15Q29 11 34 12",
    ],
    n: [
      "M15 49Q15 40 27 33L33 23Q29 30 20 31L16 37L9 35L9 29L15 22L17 16L22 13L20 5L29 10L35 6L35 12Q53 16 52 49Z",
      "M25 18L23 20M14 30L15 29M35 16Q46 21 46 41M38 40Q40 30 36 27M20 42L30 35",
    ],
    b: [
      "M13 49Q26 42 25 37C8 28 25 19 29 13A5 5 0 1 1 35 13C39 19 56 28 39 37Q38 42 51 49Z",
      "M37 18L29 29M22 35H42M24 40H40",
    ],
    r: [
      "M14 49Q22 40 21 30L14 26L12 11H21L22 17H28V10H36V17H42L43 11H52L50 26L43 30Q42 40 50 49Z",
      "M14 24H50M21 30H43M20 42H44M28 34V38",
    ],
    q: [
      "M17 49Q24 38 12 16L25 29L22 13L30 25L32 9L34 25L42 13L39 29L52 16Q40 38 47 49Z",
      "M18 36Q32 31 46 36M19 40Q32 35 45 40M19 44H45",
    ],
    k: [
      "M18 49L21 40C6 27 14 15 24 22Q32 12 40 22C50 15 58 27 43 40L46 49Z",
      "M23 22Q32 31 32 36Q32 31 41 22M20 38Q32 32 44 38M20 43Q32 37 44 43",
    ],
  },
};
export function StyledPiece({ variant, type, color }) {
  const white = color === "w",
    traditional = variant === "traditional",
    minimal = variant === "minimal";
  const [body, detail] = sets[variant][type];
  const fill = white
      ? traditional
        ? "#fff1cf"
        : "#fffef9"
      : traditional
        ? "#392929"
        : "#15212e",
    edge = white ? "#1b2430" : "#0b1118",
    inlay = white ? edge : "#f6f5ee";
  return (
    <svg
      className="piece"
      data-piece-set={variant}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <g
        stroke={edge}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth={minimal ? 3.5 : 2.6}
        fill={fill}
      >
        {type === "k" && variant !== "modern" && (
          <path d="M32 5V18M26 10H38" strokeWidth="4" />
        )}
        <path d={body} />
        {traditional &&
          type === "q" &&
          [
            [11, 15],
            [22, 12],
            [32, 9],
            [42, 12],
            [53, 15],
          ].map(([x, y]) => <circle key={x} cx={x} cy={y} r={3.1} />)}
        {detail && (
          <path
            d={detail}
            stroke={inlay}
            strokeWidth={minimal ? 3.2 : traditional ? 2 : 2.7}
            fill="none"
          />
        )}
        {minimal ? (
          <path d="M14 56H50" strokeWidth="4" />
        ) : traditional ? (
          <>
            <path d="M16 46Q12 46 13 50L8 55Q7 58 12 58H52Q57 58 56 55L51 50Q52 46 48 46Z" />
            <path d="M14 51H50" stroke={inlay} strokeWidth="2" />
          </>
        ) : (
          <path d="M14 50H50L54 56H10Z" />
        )}
      </g>
    </svg>
  );
}
