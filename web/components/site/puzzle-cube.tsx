"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// A 3x3 puzzle cube in plek's colors. It scrambles itself with layer turns, then turns
// them back until it's solved again: messy data in, clean rows out.

type Vec = [number, number, number];
type Mat = [Vec, Vec, Vec]; // rows
type Axis = 0 | 1 | 2; // x, y, z

// One color per side, in CSS space (+y points down, +z toward the viewer).
const FACES: { side: Vec; transform: string; color: string }[] = [
  { side: [0, 0, 1], transform: "translateZ(0.5em)", color: "#e8551f" },
  { side: [0, 0, -1], transform: "rotateY(180deg) translateZ(0.5em)", color: "#f6c9b4" },
  { side: [1, 0, 0], transform: "rotateY(90deg) translateZ(0.5em)", color: "#fbfbf9" },
  { side: [-1, 0, 0], transform: "rotateY(-90deg) translateZ(0.5em)", color: "#d9d8d2" },
  { side: [0, -1, 0], transform: "rotateX(90deg) translateZ(0.5em)", color: "#f08a5d" },
  { side: [0, 1, 0], transform: "rotateX(-90deg) translateZ(0.5em)", color: "#8a8a84" },
];
const INSIDE = "#141414";
const GAP = 1.05; // cubie spacing, in cubie widths

const TURN_MS = 520;
const PAUSE_MS = 260;
const SCRAMBLE_TURNS = 7;
const SOLVED_PAUSE_MS = 1800;

type Cubie = { start: Vec; pos: Vec; rot: Mat };
type Turn = { axis: Axis; layer: number; dir: 1 | -1 };

const IDENTITY: Mat = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** The rotation matrix for a quarter turn about an axis, in CSS's rotateX/Y/Z convention. */
function quarter(axis: Axis, dir: 1 | -1): Mat {
  const s = dir;
  if (axis === 0) return [[1, 0, 0], [0, 0, -s], [0, s, 0]];
  if (axis === 1) return [[0, 0, s], [0, 1, 0], [-s, 0, 0]];
  return [[0, -s, 0], [s, 0, 0], [0, 0, 1]];
}

function times(a: Mat, b: Mat): Mat {
  return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j])) as Mat;
}

function apply(m: Mat, v: Vec): Vec {
  return m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vec;
}

/** CSS transform for a cubie, with an optional in-progress layer turn in front of it. */
function cubieTransform(c: Cubie, turn?: Turn, degrees = 0): string {
  const [x, y, z] = c.pos.map((n) => n * GAP);
  const r = c.rot;
  // matrix3d is column-major.
  const m = `matrix3d(${r[0][0]},${r[1][0]},${r[2][0]},0,${r[0][1]},${r[1][1]},${r[2][1]},0,${r[0][2]},${r[1][2]},${r[2][2]},0,0,0,0,1)`;
  const base = `translate3d(${x}em,${y}em,${z}em) ${m}`;
  if (!turn || c.pos[turn.axis] !== turn.layer) return base;
  const axis = ["1,0,0", "0,1,0", "0,0,1"][turn.axis];
  return `rotate3d(${axis},${degrees * turn.dir}deg) ${base}`;
}

function solvedCubies(): Cubie[] {
  const cubies: Cubie[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    cubies.push({ start: [x, y, z], pos: [x, y, z], rot: IDENTITY });
  }
  return cubies;
}

function randomTurn(previous?: Turn): Turn {
  for (;;) {
    const turn: Turn = {
      axis: Math.floor(Math.random() * 3) as Axis,
      layer: [-1, 1][Math.floor(Math.random() * 2)],
      dir: Math.random() < 0.5 ? 1 : -1,
    };
    // Don't undo the turn just made.
    if (!previous || previous.axis !== turn.axis || previous.layer !== turn.layer) return turn;
  }
}

const SOLVED = solvedCubies();

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function PuzzleCube({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const nodes = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (reduce) return;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const cubies = solvedCubies(); // moves as the cube turns; render shows the solved start
    const done: Turn[] = [];
    let solving = false;

    const paint = (turn?: Turn, degrees = 0) =>
      cubies.forEach((c, i) => {
        const node = nodes.current[i];
        if (node) node.style.transform = cubieTransform(c, turn, degrees);
      });

    const play = (turn: Turn, then: () => void) => {
      const started = performance.now();
      const step = (now: number) => {
        if (stopped) return;
        const t = Math.min(1, (now - started) / TURN_MS);
        paint(turn, 90 * ease(t));
        if (t < 1) {
          frame = requestAnimationFrame(step);
          return;
        }
        const m = quarter(turn.axis, turn.dir);
        for (const c of cubies) {
          if (c.pos[turn.axis] !== turn.layer) continue;
          c.pos = apply(m, c.pos);
          c.rot = times(m, c.rot);
        }
        paint();
        timer = setTimeout(then, PAUSE_MS);
      };
      frame = requestAnimationFrame(step);
    };

    const next = () => {
      if (done.length < SCRAMBLE_TURNS && !solving) {
        const turn = randomTurn(done.at(-1));
        done.push(turn);
        play(turn, next);
      } else if (done.length > 0) {
        solving = true;
        const last = done.pop()!;
        play({ ...last, dir: last.dir === 1 ? -1 : 1 }, next);
      } else {
        solving = false;
        timer = setTimeout(next, SOLVED_PAUSE_MS);
      }
    };
    timer = setTimeout(next, 600);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [reduce]);

  return (
    <div className={cn("puzzle-scene grid aspect-square place-items-center", className)} aria-hidden>
      <div className={cn("puzzle-cube relative h-[1em] w-[1em]", !reduce && "puzzle-spin")}>
        {SOLVED.map((c, i) => (
          <div
            key={c.start.join()}
            ref={(node) => {
              nodes.current[i] = node;
            }}
            className="puzzle-cubie absolute inset-0"
            style={{ transform: cubieTransform(c) }}
          >
            {FACES.map((face) => {
              const outside = face.side.every((s, axis) => s === 0 || s === c.start[axis]);
              return (
                <div key={face.transform} className="puzzle-face absolute inset-0" style={{ transform: face.transform }}>
                  <span style={{ background: outside ? face.color : INSIDE }} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
