"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// A 3x3 puzzle cube in plek's colors. It scrambles itself with layer turns, then turns them
// back until it's solved again: messy data in, clean rows out.
//
// Drawn as flat SVG shapes, sorted back to front each frame, so it looks the same in every
// browser (CSS 3D flickers when faces this close together turn).

type Vec = [number, number, number];
type Mat = [Vec, Vec, Vec]; // rows
type Axis = 0 | 1 | 2; // x, y, z (y points down, z toward the viewer)
type Cubie = { start: Vec; pos: Vec; rot: Mat };
type Turn = { axis: Axis; layer: number; dir: 1 | -1 };

// Each side: its outward direction, two edge directions, and its sticker color.
const SIDES: { normal: Vec; u: Vec; v: Vec; color: string }[] = [
  { normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], color: "#e8551f" },
  { normal: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0], color: "#f6c9b4" },
  { normal: [1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], color: "#fbfbf9" },
  { normal: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], color: "#d9d8d2" },
  { normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], color: "#f08a5d" },
  { normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1], color: "#8a8a84" },
];
const INK = "#141414";
const GAP = 1.04; // cubie spacing, in cubie widths
const STICKER = 0.4; // half-width of a sticker (the cubie's half-width is 0.5)
const CAMERA = 14; // distance from the camera, in cubie widths
const TILT = (-26 * Math.PI) / 180;
const SPIN_START = (-36 * Math.PI) / 180;
const SPIN_PER_MS = (12 * Math.PI) / 180 / 1000; // 12 degrees a second

const TURN_MS = 900;
const PAUSE_MS = 900;
const SCRAMBLE_TURNS = 6;
const SOLVED_PAUSE_MS = 2600;

const IDENTITY: Mat = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function rotation(axis: Axis, angle: number): Mat {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axis === 0) return [[1, 0, 0], [0, c, -s], [0, s, c]];
  if (axis === 1) return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}

function times(a: Mat, b: Mat): Mat {
  return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j])) as Mat;
}

function apply(m: Mat, v: Vec): Vec {
  return m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vec;
}

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const round = (m: Mat): Mat => m.map((row) => row.map(Math.round)) as Mat;

function solvedCubies(): Cubie[] {
  const cubies: Cubie[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    cubies.push({ start: [x, y, z], pos: [x, y, z], rot: IDENTITY });
  }
  return cubies;
}

/** The SVG for the whole cube at one moment: a turn in progress (or none) and the spin angle. */
function draw(cubies: Cubie[], spin: number, turn?: Turn, angle = 0): string {
  const view = times(rotation(0, TILT), rotation(1, spin));
  const turning = turn ? rotation(turn.axis, angle * turn.dir) : IDENTITY;
  const project = (p: Vec) => {
    const k = CAMERA / (CAMERA - p[2]);
    return `${(p[0] * k).toFixed(3)},${(p[1] * k).toFixed(3)}`;
  };

  const shapes = cubies.map((c) => {
    const m = turn && c.pos[turn.axis] === turn.layer ? times(view, turning) : view;
    const center = apply(m, scale(c.pos, GAP));
    const faces: string[] = [];
    for (const side of SIDES) {
      const toWorld = (v: Vec) => apply(m, apply(c.rot, v));
      const normal = toWorld(side.normal);
      const faceCenter = add(center, scale(normal, 0.5));
      // Only faces pointing toward the camera.
      if (normal[0] * -faceCenter[0] + normal[1] * -faceCenter[1] + normal[2] * (CAMERA - faceCenter[2]) <= 0) continue;
      const u = toWorld(side.u);
      const v = toWorld(side.v);
      const square = (half: number) =>
        [[-1, -1], [1, -1], [1, 1], [-1, 1]]
          .map(([a, b]) => project(add(faceCenter, add(scale(u, a * half), scale(v, b * half)))))
          .join(" ");
      faces.push(`<polygon points="${square(0.5)}" fill="${INK}" stroke="${INK}" stroke-width="0.02"/>`);
      const outside = side.normal.every((n, axis) => n === 0 || n === c.start[axis]);
      if (outside) {
        faces.push(
          `<polygon points="${square(STICKER)}" fill="${side.color}" stroke="${side.color}" stroke-width="0.09" stroke-linejoin="round"/>`,
        );
      }
    }
    return { depth: center[2], svg: faces.join("") };
  });

  // Back to front: the cubie farthest from the camera first.
  return shapes
    .sort((a, b) => a.depth - b.depth)
    .map((s) => s.svg)
    .join("");
}

function randomTurn(previous?: Turn): Turn {
  for (;;) {
    const turn: Turn = {
      axis: Math.floor(Math.random() * 3) as Axis,
      layer: Math.random() < 0.5 ? -1 : 1,
      dir: Math.random() < 0.5 ? 1 : -1,
    };
    if (!previous || previous.axis !== turn.axis || previous.layer !== turn.layer) return turn;
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function PuzzleCube({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const group = useRef<SVGGElement>(null);

  useEffect(() => {
    const node = group.current;
    if (!node) return;
    const cubies = solvedCubies();
    if (reduce) {
      node.innerHTML = draw(cubies, SPIN_START);
      return;
    }

    const born = performance.now();
    const done: Turn[] = [];
    let solving = false;
    let turn: Turn | undefined;
    let turnStarted = 0;
    let waitUntil = born + 800;
    let frame = 0;

    const tick = (now: number) => {
      const spin = SPIN_START + (now - born) * SPIN_PER_MS;
      if (turn) {
        const t = Math.min(1, (now - turnStarted) / TURN_MS);
        if (t < 1) {
          node.innerHTML = draw(cubies, spin, turn, (Math.PI / 2) * ease(t));
        } else {
          const quarter = round(rotation(turn.axis, (Math.PI / 2) * turn.dir));
          for (const c of cubies) {
            if (c.pos[turn.axis] !== turn.layer) continue;
            c.pos = apply(quarter, c.pos);
            c.rot = round(times(quarter, c.rot));
          }
          turn = undefined;
          waitUntil = now + (solving && done.length === 0 ? SOLVED_PAUSE_MS : PAUSE_MS);
          if (done.length === 0) solving = false;
          node.innerHTML = draw(cubies, spin);
        }
      } else {
        node.innerHTML = draw(cubies, spin);
        if (now >= waitUntil) {
          if (!solving && done.length < SCRAMBLE_TURNS) {
            turn = randomTurn(done.at(-1));
            done.push(turn);
          } else {
            solving = true;
            const last = done.pop()!;
            turn = { ...last, dir: last.dir === 1 ? -1 : 1 };
          }
          turnStarted = now;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce]);

  return (
    <svg viewBox="-2.75 -2.75 5.5 5.5" className={cn("aspect-square", className)} aria-hidden>
      <g ref={group} />
    </svg>
  );
}
