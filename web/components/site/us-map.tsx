"use client";

import { AnimatePresence, motion } from "motion/react";
import map from "@/lib/us-dots.json";

// A dotted map of the lower 48. lib/us-dots.json holds the dot grid, made
// once from US Census state shapes (us-atlas, Albers projection).

export type City = keyof typeof map.cities;

const GLOW = 70; // dots within this many units of the city turn orange
// Other cities that blink now and then, so the map feels alive.
const PINGS: [City, number][] = [
  ["seattle", 0], ["chicago", 1.3], ["nyc", 0.6], ["denver", 2.1], ["atlanta", 1.7],
  ["la", 2.6], ["boston", 3.1], ["minneapolis", 0.9], ["nashville", 2.4], ["slc", 3.4], ["sf", 1.1],
];

export function UsMap({ city, className }: { city: City; className?: string }) {
  const [cx, cy] = map.cities[city];
  return (
    <svg viewBox={`0 0 ${map.width} ${map.height}`} className={className} aria-hidden="true">
      {map.dots.map(([x, y]) => {
        const near = Math.max(0, 1 - Math.hypot(x - cx, y - cy) / GLOW);
        return (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={near > 0 ? 3.6 : 3.1}
            className="us-dot"
            style={{ fill: near > 0 ? "var(--accent)" : "var(--foreground)", opacity: near > 0 ? 0.4 + near * 0.6 : 0.2 }}
          />
        );
      })}

      {PINGS.map(([name, delay]) => {
        const [x, y] = map.cities[name];
        return <circle key={name} cx={x} cy={y} r={3} className="ping" style={{ animationDelay: `${delay}s` }} />;
      })}

      <AnimatePresence initial={false}>
        <motion.g
          key={city}
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
        >
          <circle cx={cx} cy={cy} r={10} className="ripple" />
          <circle cx={cx} cy={cy} r={10} className="ripple" style={{ animationDelay: "1.2s" }} />
          <g transform={`translate(${cx - 20} ${cy - 58}) scale(1.33)`} stroke="var(--foreground)" strokeWidth={1.8} strokeLinejoin="round">
            <path d="M15 44S0 28 0 15a15 15 0 0 1 30 0c0 13-15 29-15 29z" fill="var(--accent)" />
            <circle cx={15} cy={15} r={5.5} fill="#ffffff" />
          </g>
        </motion.g>
      </AnimatePresence>
    </svg>
  );
}
