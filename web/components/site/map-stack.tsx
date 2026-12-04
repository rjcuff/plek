// plek's hero picture: a stack of map sheets with a pin on top, drawn like a
// printed map (flat colors, ink outlines, no gradients). Our own drawing.

const CX = 200; // center x of every sheet
const HALF_W = 130; // half the sheet's width
const HALF_H = 72; // half the sheet's height (isometric squash)
const THICK = 12; // sheet thickness
const INK = "#141414";

type Sheet = { y: number; top: string; side: string };

// Bottom to top. The last one is the map.
const SHEETS: Sheet[] = [
  { y: 258, top: "#e8551f", side: "#c4441a" },
  { y: 232, top: "#f4c9a8", side: "#e3ad87" },
  { y: 196, top: "#f3eee3", side: "#ddd5c4" },
];

const pt = (p: readonly number[]) => `${p[0]},${p[1]}`;

function corners(y: number) {
  return { t: [CX, y - HALF_H], r: [CX + HALF_W, y], b: [CX, y + HALF_H], l: [CX - HALF_W, y] };
}

/** A point on the top sheet, from grid coords u, v in 0..1 (u runs left to bottom, v runs left to top). */
function onMap(y: number, u: number, v: number) {
  const { t, b, l } = corners(y);
  return [l[0] + (b[0] - l[0]) * u + (t[0] - l[0]) * v, l[1] + (b[1] - l[1]) * u + (t[1] - l[1]) * v];
}

function quad(y: number, u0: number, v0: number, u1: number, v1: number) {
  return [onMap(y, u0, v0), onMap(y, u1, v0), onMap(y, u1, v1), onMap(y, u0, v1)].map(pt).join(" ");
}

// Street lines across the map, as grid positions.
const STREETS = [0.28, 0.58, 0.8];
// A park and a lake, as grid rectangles.
const PARK = [0.6, 0.06, 0.78, 0.26];
const LAKE = [0.06, 0.62, 0.26, 0.78];
// Businesses, as grid points.
const SHOPS = [[0.15, 0.2], [0.45, 0.42], [0.7, 0.7], [0.9, 0.4], [0.42, 0.9]];

export function MapStack({ className }: { className?: string }) {
  const top = SHEETS[SHEETS.length - 1].y;
  return (
    <svg viewBox="0 0 400 380" className={className} aria-hidden="true">
      {SHEETS.map((s) => {
        const { t, r, b, l } = corners(s.y);
        const down = (p: number[]) => [p[0], p[1] + THICK];
        return (
          <g key={s.y} stroke={INK} strokeWidth={1.5} strokeLinejoin="round">
            <polygon points={[l, b, down(b), down(l)].map(pt).join(" ")} fill={s.side} />
            <polygon points={[b, r, down(r), down(b)].map(pt).join(" ")} fill={s.side} />
            <polygon points={[t, r, b, l].map(pt).join(" ")} fill={s.top} />
          </g>
        );
      })}

      {/* the map on the top sheet */}
      <polygon points={quad(top, PARK[0], PARK[1], PARK[2], PARK[3])} fill="#cfe1bf" />
      <polygon points={quad(top, LAKE[0], LAKE[1], LAKE[2], LAKE[3])} fill="#c9dde8" />
      {STREETS.map((s) => (
        <g key={s} stroke="#ffffff" strokeWidth={6}>
          <line x1={onMap(top, s, 0.02)[0]} y1={onMap(top, s, 0.02)[1]} x2={onMap(top, s, 0.98)[0]} y2={onMap(top, s, 0.98)[1]} />
          <line x1={onMap(top, 0.02, s)[0]} y1={onMap(top, 0.02, s)[1]} x2={onMap(top, 0.98, s)[0]} y2={onMap(top, 0.98, s)[1]} />
        </g>
      ))}
      {SHOPS.map(([u, v]) => {
        const [x, y] = onMap(top, u, v);
        return <circle key={`${u}-${v}`} cx={x} cy={y} r={4.5} fill="#e8551f" stroke={INK} strokeWidth={1.5} />;
      })}

      {/* the pin */}
      <ellipse cx={CX} cy={top + 2} rx={12} ry={4.5} fill={INK} opacity={0.2} />
      <g className="pin-bob" stroke={INK} strokeWidth={2} strokeLinejoin="round">
        <path d="M200 194c0 0-42-46-42-80a42 42 0 0 1 84 0c0 34-42 80-42 80z" fill="#e8551f" />
        <circle cx={200} cy={114} r={15} fill="#ffffff" />
      </g>
    </svg>
  );
}
