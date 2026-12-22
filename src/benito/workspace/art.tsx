// BenitoTools: disegni dei riquadri grandi della home.
import React, { ReactNode } from 'react';
import type { Kind } from './kinds';

const bars = Array.from(
  { length: 21 },
  (_, i) => 0.14 + 0.8 * Math.abs(Math.sin(i * 0.21) * Math.sin(i * 0.83 + 1))
);

const DRAW: Partial<Record<Kind, ReactNode>> = {
  pdf: (
    <>
      <g transform="translate(120 34) rotate(7) scale(1.5)">
        <path fill="#fff" d="M0 0h100v138H0z" />
        <path
          fill="#ffd9d1"
          d="M14 30h72v12H14zM14 60h72v12H14zM14 90h72v12H14z"
        />
        <path
          fill="#c4c4cc"
          d="M14 16h40v5H14zM14 45h72v12H14zM14 75h72v12H14z"
        />
      </g>
      <g transform="translate(52 58) rotate(-6) scale(1.5)">
        <path fill="#0d7a4f" d="M0 0h100v138H0z" />
        <path
          d="M0 60h100M74 60a24 24 0 1 1-48 0a24 24 0 1 1 48 0"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
        />
        <circle cx="50" cy="60" r="8" fill="#fff" />
        <path fill="#fff" d="M10 98h52v7H10zM10 111h34v7H10z" />
      </g>
    </>
  ),
  foto: (
    <g transform="translate(26 62) rotate(-4)">
      <path fill="#fff" d="M-10-10h250v172H-10z" />
      <svg
        width="230"
        height="152"
        viewBox="0 0 640 420"
        preserveAspectRatio="xMidYMid slice"
      >
        <path fill="#ff8a5c" d="M0 0h640v420H0z" />
        <circle cx="455" cy="205" r="82" fill="#ffe08a" />
        <path fill="#1d4e89" d="M0 238h640v182H0z" />
        <path
          d="M0 268q40-14 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0v160H0z"
          fill="#173f70"
        />
        <path
          d="M392 262h126M412 286h86M428 310h54"
          stroke="#ffe08a"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path d="M262 70v196H152z" fill="#fff" />
        <path d="M276 108v158h74z" fill="#e63b2e" />
        <path d="M130 280h250l-34 52H168z" fill="#3a2317" />
        <path d="M269 62v220" stroke="#3a2317" strokeWidth="7" />
        <path
          d="M0 346q40-16 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0v90H0z"
          fill="#10305a"
        />
      </svg>
    </g>
  ),
  video: (
    <>
      <rect x="40" y="62" width="226" height="128" rx="10" fill="#17171b" />
      <path d="M134 96v60l48-30z" fill="#fff" />
      <rect
        x="40"
        y="202"
        width="226"
        height="22"
        rx="6"
        fill="#fff"
        opacity=".35"
      />
      <rect x="78" y="202" width="110" height="22" rx="6" fill="#fff" />
    </>
  ),
  audio: bars.map((h, i) => (
    <rect
      key={i}
      x={24 + i * 12}
      y={140 - h * 76}
      width="7"
      height={h * 152}
      rx="3.5"
      fill="#17171b"
    />
  ))
};

export function Art({ kind }: { kind: Kind }) {
  return (
    <svg
      className="art"
      viewBox="0 0 300 260"
      preserveAspectRatio="xMaxYMid meet"
      aria-hidden
    >
      {DRAW[kind]}
    </svg>
  );
}
