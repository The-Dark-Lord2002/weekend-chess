import React from "react";

export function Piece({ type, color }) {
  const white = color === "w";
  const ink = "#20223a",
    fill = white ? "#fffef7" : ink,
    line = white ? ink : "#e9e9ff";
  return (
    <svg className="piece" viewBox="0 0 64 64" aria-hidden="true">
      <g
        fill={fill}
        stroke={ink}
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {type === "p" && (
          <>
            <path d="M17 51Q17 44 24 40L27 32Q18 28 22 18A11 11 0 0 1 42 18Q46 28 37 32L40 40Q47 44 47 51Z" />
            <path d="M18 48H46Q51 48 51 55H13Q13 48 18 48Z" />
            <path stroke={line} strokeWidth="2" d="M20 48H44M26 32H38" />
          </>
        )}
        {type === "r" && (
          <>
            <path d="M13 10H21V18H28V10H36V18H43V10H51V24L44 30L45 44L50 49H14L19 44L20 30L13 24Z" />
            <path
              stroke={line}
              strokeWidth="2"
              d="M16 24H48M21 30H43M20 43H44"
            />
          </>
        )}
        {type === "n" && (
          <>
            <path d="M14 50C15 40 29 38 29 26L21 33L16 34L12 39L6 34L9 26L20 14L18 6L28 11C48 9 54 28 52 50Z" />
            <path
              d="M29 15Q43 18 44 40M30 26L33 23M13 31L14 30"
              stroke={line}
              fill="none"
              strokeWidth="2.3"
            />
            <circle cx="22" cy="21" r="2" stroke="none" fill={line} />
          </>
        )}
        {type === "b" && (
          <>
            <path d="M16 50Q18 44 25 40L25 37C10 27 24 20 32 10C40 20 54 27 39 37L39 40Q46 44 48 50Z" />
            <circle cx="32" cy="10" r="4" />
            <path
              d="M39 19L31 28M24 36H40M25 41H39"
              stroke={line}
              strokeWidth="2.3"
            />
          </>
        )}
        {type === "q" && (
          <>
            <path d="M19 48L9 18L22 30L20 13L29 28L32 10L35 28L44 13L42 30L55 18L45 48Z" />
            {[
              [9, 18],
              [20, 13],
              [32, 9],
              [44, 13],
              [55, 18],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="3.3" />
            ))}
            <path
              d="M18 37Q32 33 46 37M20 43Q32 39 44 43"
              stroke={line}
              strokeWidth="2"
              fill="none"
            />
          </>
        )}
        {type === "k" && (
          <>
            <path d="M32 5V17M26 10H38" strokeWidth="3.8" />
            <path d="M19 49L16 37C4 21 19 14 26 21Q32 11 38 21C45 14 60 21 48 37L45 49Z" />
            <path
              d="M26 22Q32 30 32 34Q32 30 38 22M17 37Q32 32 47 37M19 43Q32 38 45 43"
              stroke={line}
              strokeWidth="2"
              fill="none"
            />
          </>
        )}
        {type !== "p" && (
          <>
            <path d="M16 48H48Q53 48 54 56H10Q11 48 16 48Z" />
            {!white && <path d="M17 48H47" stroke={line} strokeWidth="2" />}
          </>
        )}
      </g>
    </svg>
  );
}

const bg = ["#ffcf99", "#a1dddd", "#b6c8ff", "#ffc1cb", "#ccbcff", "#ffe38b"];
export function Avatar({ index: i }) {
  const hair = [
    "#44312e",
    "#302739",
    "#292534",
    "#763c25",
    "#282337",
    "#533221",
  ][i % 6];
  const skin = [
    "#ffbc86",
    "#ffd3ac",
    "#e49a68",
    "#ffcea4",
    "#bd7249",
    "#f8b781",
  ][i % 6];
  const glasses = i % 3 === 0,
    long = i % 3 === 1;
  return (
    <svg className="avatar" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill={bg[i % 6]} />
      <rect
        x="10"
        y="6"
        width="28"
        height={long ? 33 : 23}
        rx="13"
        fill={hair}
      />
      <path
        d="M5 51Q7 36 24 36T43 51"
        fill={
          ["#287675", "#7742aa", "#cd5337", "#32649f", "#f4e3b2", "#477270"][
            i % 6
          ]
        }
      />
      <path d="M20 32V38Q24 43 28 38V32" fill={skin} />
      <g fill={skin}>
        <circle cx="13" cy="25" r="3" />
        <circle cx="35" cy="25" r="3" />
        <rect x="13" y="11" width="22" height="25" rx="11" />
      </g>
      <path
        d={
          long
            ? "M11 22Q19 22 23 14Q27 20 37 21Q37 6 24 6Q10 6 11 22"
            : "M12 23L15 15Q19 19 31 14L36 22Q39 9 29 7Q18 2 14 10Q7 11 12 23"
        }
        fill={hair}
      />
      {i % 6 === 4 && (
        <g fill={hair}>
          {[14, 20, 26, 32].map((x) => (
            <circle key={x} cx={x} cy={12 - Math.sin(x / 6) * 2} r="5" />
          ))}
        </g>
      )}
      <g stroke="#312638" strokeWidth="1.5" strokeLinecap="round" fill="none">
        {glasses && (
          <>
            <circle cx="18.5" cy="24" r="4" />
            <circle cx="29.5" cy="24" r="4" />
            <path d="M23 23H25" />
          </>
        )}
        <path d="M19 23V24M29 23V24M21 30Q24 33 27 30" />
      </g>
    </svg>
  );
}
