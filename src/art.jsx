import React from "react";
import { useAppearance } from "./Appearance";
import { StyledPiece } from "./PieceSets";
import { avatarId, portraits } from "./avatars";

export function Piece({ type, color, variant }) {
  const { style } = useAppearance();
  const set = variant ?? style;
  if (set !== "classic")
    return <StyledPiece variant={set} type={type} color={color} />;
  const white = color === "w";
  const ink = "#17271f",
    fill = white ? "#fffef7" : ink,
    line = white ? ink : "#ebf3e9";
  return (
    <svg
      className="piece"
      data-piece-set="classic"
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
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
export function Avatar({ id, index }) {
  const avatar = avatarId(id, index);
  const i = portraits.indexOf(avatar);
  if (i === -1) return <Animal species={avatar} />;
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
    <svg
      className="avatar"
      data-avatar={avatar}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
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

// Illustrated at 48px so the features stay legible in the match table.
const coats = {
  fox: ["#b2e2e0", "#df6128"],
  panda: ["#e6d3ff", "#fffdf3"],
  owl: ["#ffd69d", "#425b79"],
  cat: ["#fbe193", "#3d374f"],
  bear: ["#add9fa", "#925437"],
  rabbit: ["#ffcad2", "#fff4e6"],
};
function Animal({ species }) {
  const [back, fur] = coats[species];
  const ink = "#282336",
    cream = "#fff6df";
  const owl = species === "owl",
    cat = species === "cat",
    panda = species === "panda",
    bunny = species === "rabbit",
    fox = species === "fox";
  return (
    <svg
      className="avatar"
      data-avatar={species}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <rect width="48" height="48" fill={back} />
      <path d="M8 51Q11 35 24 35Q37 35 40 51" fill={panda ? ink : fur} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(24 0) scale(${side} 1)`}>
          {bunny ? (
            <g transform="rotate(13 8 15)">
              <ellipse cx="8" cy="14" rx="5.6" ry="13" fill={fur} />
              <ellipse cx="8" cy="14" rx="2.8" ry="9" fill="#ee9c9b" />
            </g>
          ) : fox || cat || owl ? (
            <>
              <path d="M4 16L17 5Q19 11 16 24Z" fill={fur} />
              {!owl && (
                <path
                  d="M9 16L15 10L15 20Z"
                  fill={fox ? "#7e3125" : "#df8893"}
                />
              )}
            </>
          ) : (
            <>
              <circle cx="12" cy="14" r="7" fill={panda ? ink : fur} />
              {!panda && <circle cx="12" cy="14" r="3.8" fill="#603625" />}
            </>
          )}
        </g>
      ))}
      <path
        d={
          fox
            ? "M6 30Q11 10 24 11Q37 10 42 30L24 42Z"
            : "M6 28Q7 11 24 11Q41 11 42 28Q42 41 24 41Q6 41 6 28"
        }
        fill={fur}
      />
      {fox && <path d="M6 30Q17 27 24 35Q31 27 42 30L24 42Z" fill={cream} />}
      {species === "bear" && (
        <ellipse cx="24" cy="32" rx="8" ry="6" fill="#ffc888" />
      )}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(24 0) scale(${side} 1)`}>
          {panda && (
            <ellipse
              cx="7.5"
              cy="26"
              rx="5.4"
              ry="6.8"
              transform="rotate(-28 7.5 26)"
              fill={ink}
            />
          )}
          {(cat || owl) && (
            <circle
              cx="7.5"
              cy="25"
              r={owl ? 8 : 4.5}
              fill={owl ? cream : "#c2ef98"}
            />
          )}
          <circle cx="7.5" cy="25.5" r={owl ? 4.3 : 2.6} fill={ink} />
          <circle cx="6.7" cy="24.5" r={panda ? 1.65 : 0.94} fill="white" />
          {bunny && <ellipse cx="11" cy="30" rx="3.4" ry="2" fill="#ffb5ad" />}
          {cat && (
            <path
              d="M11 31L21 29M11 33L21 35"
              stroke={cream}
              strokeWidth="1.2"
            />
          )}
        </g>
      ))}
      {owl ? (
        <path d="M20 31L24 37L28 31L24 29Z" fill="#f3a322" />
      ) : (
        <>
          <path
            d="M20.5 30Q24 28.5 27.5 30Q27 33 24 33Q21 33 20.5 30"
            fill={cat || bunny ? "#e68287" : ink}
          />
          <path
            d="M21 34Q22 36 24 33Q26 36 27 34"
            stroke={cat ? cream : ink}
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </svg>
  );
}
