import React from "react";

// The bevel, enamel and chess king share a palette, but the two crests have
// different silhouettes. Each flank is mirrored about the middle of the sign.
export function ResultCrest({ lost }) {
  const rim = lost ? "#ff8c76" : "#ffda79";
  const shine = lost ? "#ffe0be" : "#fffbd0";
  const mid = lost ? "#f03d36" : "#f6b533";
  const shade = lost ? "#7f0d1e" : "#88440d";
  const dark = lost ? "#25070e" : "#23140b";
  const metal = "url(#resultMetal)";
  const gem = "url(#resultGem)";
  const face =
    "M53 202 L104 144 H318 L342 132 H458 L482 144 H696 L747 202 L696 260 H482 L456 272 H344 L318 260 H104 Z";
  return (
    <svg
      className="resultCrest"
      viewBox="0 0 800 338"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="resultMetal" x2="0" y2="1">
          <stop stopColor={shine} />
          <stop offset=".24" stopColor={rim} />
          <stop offset=".48" stopColor={mid} />
          <stop offset=".6" stopColor={shade} />
          <stop offset=".85" stopColor={mid} />
          <stop offset="1" stopColor={shine} />
        </linearGradient>
        <radialGradient id="resultGem" cy=".35" r=".7">
          <stop stopColor={lost ? "#8d1b28" : "#71420b"} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <linearGradient id="resultEnamel" x2="0" y2="1">
          <stop stopColor={shade} />
          <stop offset=".16" stopColor={lost ? "#440e19" : "#3b270f"} />
          <stop offset=".74" stopColor={dark} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
      </defs>
      {[false, true].map((mirror) => (
        <g
          key={String(mirror)}
          transform={mirror ? "translate(800 0) scale(-1 1)" : undefined}
        >
          <g className="crestFlank" stroke={shade} strokeWidth="2" fill={metal}>
            {lost ? (
              <>
                <path d="M342 116 245 86 269 112 149 81 206 148 179 143 232 176 360 183Z" />
                <path d="M116 222 73 300 189 267 156 306 283 265 254 292 374 246Z" />
                <path
                  fill={dark}
                  d="M111 264 97 282 187 258 174 276 253 251ZM198 110 236 148 294 152Z"
                />
                <path
                  fill={rim}
                  stroke="none"
                  d="M77 295 114 230 149 236ZM164 299 192 265 233 256ZM158 88 206 118 226 137Z"
                />
                <path d="M78 131 104 141 93 155ZM57 258 69 242 70 267ZM233 302 247 286 256 289Z" />
              </>
            ) : (
              <>
                <path d="M349 91 Q277 99 170 27 L207 86 Q146 79 82 48 L132 115 56 94 Q76 144 150 178 L359 165Z" />
                <path
                  fill={dark}
                  d="M318 142 Q240 119 198 55 Q261 106 321 111ZM265 153 Q175 141 118 77 Q171 108 241 115ZM206 166 Q123 151 85 115Z"
                />
                <path
                  fill={shine}
                  stroke="none"
                  d="M174 31 Q267 91 339 93 L325 101 Q239 83 174 31ZM89 54 Q159 86 210 88 L222 100 Q158 90 89 54Z"
                />
                <path d="M133 237 96 289 210 260 195 284 331 248Z" />
                <path fill={shade} d="M123 270 146 245 219 248Z" />
                <path d="M335 132 289 61 320 75 342 117Z" />
              </>
            )}
            <path d="M50 183 66 202 50 221 11 202Z" fill={gem} />
            <path fill={shine} stroke="none" d="M20 202 50 190 44 202Z" />
          </g>
        </g>
      ))}
      <g className="crestSeal">
        <path
          d="M400 5 432 30 462 39 471 68 494 92 459 153 400 167 341 153 306 92 329 68 338 39 368 30Z"
          fill={metal}
          stroke={shade}
          strokeWidth="3"
        />
        <circle
          cx="400"
          cy="93"
          r="68"
          fill={dark}
          stroke={shine}
          strokeWidth="2"
        />
        <circle
          cx="400"
          cy="93"
          r="60"
          fill={gem}
          stroke={mid}
          strokeWidth="3"
        />
        <g transform="translate(400 88)">
          <g className="crestKing" strokeLinejoin="round">
            <path
              d="M-5 -45 H5 V-36 H14 V-28 H5 V-17 H-5 V-28 H-14 V-36 H-5Z"
              fill={rim}
              stroke={shine}
              strokeWidth="1.5"
            />
            <path
              d="M-27 30 -22 22 Q-21 7 -31 -5 C-40 -22 -21 -33 -11 -18 L0 -24 11 -18 C21 -33 40 -22 31 -5 Q21 7 22 22 L27 30 31 39 H-31Z"
              fill={metal}
              stroke={shine}
              strokeWidth="2"
            />
            <path
              d="M-29 -14 -15 -4 -9 8 -20 7ZM29 -14 15 -4 9 8 20 7ZM-20 14H20V19H-20ZM-25 29H25L27 33H-27Z"
              fill={shade}
            />
            <path d="M0 -16 7 -8 0 5 -7 -8Z" fill={gem} stroke={shine} />
          </g>
        </g>
      </g>
      <g className="crestPlate">
        <path
          d="M240 245 344 301 367 298 400 330 433 298 456 301 560 245Z"
          fill={metal}
          stroke={shade}
          strokeWidth="3"
        />
        <path d="M307 258 362 289 400 280 438 289 493 258Z" fill={dark} />
        <path d={face} fill={metal} stroke={shade} strokeWidth="12" />
        <path d={face} fill="none" stroke={shine} strokeWidth="3" />
        <path
          d="M66 202 110 153 H321 L345 141 H455 L479 153 H690 L734 202 690 251 H479 L453 263 H347 L321 251 H110Z"
          fill="url(#resultEnamel)"
          stroke={dark}
          strokeWidth="3"
        />
        <path
          d="M91 202 120 166 H680 L709 202 680 238 H120Z"
          fill="none"
          stroke={mid}
          strokeWidth="1.5"
          opacity=".8"
        />
        {[97, 703].map((x) => (
          <g key={x} transform={"translate(" + x + " 202)"}>
            <path d="M-13 0 0 -19 13 0 0 19Z" fill={metal} stroke={shine} />
            <path d="M-6 0 0 -11 6 0 0 11Z" fill={gem} />
          </g>
        ))}
        <path
          d="M400 262 429 285 400 316 371 285Z"
          fill={gem}
          stroke={rim}
          strokeWidth="3"
        />
        <path d="M400 271 418 285 400 307 382 285Z" fill={mid} />
        <path d="M400 271 382 285 400 282 418 285Z" fill={shine} />
        <path d="M400 282 418 285 400 307Z" fill={shade} />
        <path
          className="crestGlint"
          d="M146 118 150 139 185 144 150 148 146 172 142 148 109 144 142 139Z"
          fill={shine}
        />
      </g>
    </svg>
  );
}
