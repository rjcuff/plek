"use client";

import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// The hero's centerpiece: the plek mark as a thick solid tile. The depth is stacked flat
// layers (no CSS 3D), so it looks the same in every browser. It floats and a light sweeps
// across its face.

const DEPTH = 26; // layers behind the face, one unit apart
const SIZE = 180;
const X = 46;
const Y = 34;
const RADIUS = 46;
// The plek P, scaled from the 32-unit logo to the face.
const SCALE = SIZE / 32;
const P_PATH = "M10 26V13.5a6.5 6.5 0 1 1 6.5 6.5H13";

export function PlekBlock({ className }: { className?: string }) {
  const reduce = useReducedMotion();

  return (
    <svg viewBox="0 0 280 290" className={cn("plek-block", reduce && "plek-block-still", className)} aria-hidden>
      <defs>
        <linearGradient id="plek-face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b2b2a" />
          <stop offset="1" stopColor="#111111" />
        </linearGradient>
        <linearGradient id="plek-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.09" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="plek-face-clip">
          <rect x={X} y={Y} width={SIZE} height={SIZE} rx={RADIUS} />
        </clipPath>
      </defs>

      <ellipse className="block-shadow" cx={X + SIZE / 2 + 14} cy="272" rx="92" ry="9" fill="#141414" opacity="0.1" />

      <g className="block-float">
        {/* The sides: layers stepping back toward the lower right, darkest at the back. */}
        {Array.from({ length: DEPTH }, (_, i) => {
          const d = DEPTH - i;
          const shade = 10 + Math.round((i / DEPTH) * 18);
          return (
            <rect
              key={d}
              x={X + d}
              y={Y + d}
              width={SIZE}
              height={SIZE}
              rx={RADIUS}
              fill={`rgb(${shade} ${shade} ${shade})`}
            />
          );
        })}
        <rect x={X + 1} y={Y + 1} width={SIZE} height={SIZE} rx={RADIUS} fill="#3a3a38" />

        {/* The face, with a thin light edge on the top left. */}
        <rect x={X} y={Y} width={SIZE} height={SIZE} rx={RADIUS} fill="url(#plek-face)" />
        <rect x={X + 1.5} y={Y + 1.5} width={SIZE - 3} height={SIZE - 3} rx={RADIUS - 1.5} fill="none" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.5" />

        <g transform={`translate(${X} ${Y}) scale(${SCALE})`}>
          {/* The P, raised a little off the face. */}
          <path d={P_PATH} transform="translate(0.45 0.45)" fill="none" stroke="#000000" strokeOpacity="0.55" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d={P_PATH} fill="none" stroke="#fbfbf9" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16.5" cy="13.5" r="2.6" fill="#e8551f" />
        </g>

        {/* A slow band of light across the face. */}
        <g clipPath="url(#plek-face-clip)">
          <rect className="block-sheen" x={X - 120} y={Y - 20} width="90" height={SIZE + 40} fill="url(#plek-sheen)" transform={`skewX(-18)`} />
        </g>
      </g>
    </svg>
  );
}
