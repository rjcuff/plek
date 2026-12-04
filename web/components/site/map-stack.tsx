// plek's hero object: a stack of map tiles with a pin standing on top,
// drawn in isometric SVG. Our own picture (no third-party art).

const CX = 200; // center x of every tile
const HALF_W = 130; // half the tile's width
const HALF_H = 72; // half the tile's height (isometric squash)
const THICK = 14; // tile thickness

type Tile = { y: number; top: string; left: string; right: string; opacity: number };

// Bottom to top: orange glass layers, then the white map tile.
const TILES: Tile[] = [
  { y: 262, top: "#ffd2bd", left: "#f3a27c", right: "#e8865a", opacity: 0.55 },
  { y: 238, top: "#ffc3a6", left: "#f29467", right: "#e5773f", opacity: 0.7 },
  { y: 214, top: "#ffb48f", left: "#ee8452", right: "#df6a2f", opacity: 0.85 },
  { y: 186, top: "#ffffff", left: "#ece9e2", right: "#dcd8cf", opacity: 1 },
];

const pt = (x: number, y: number) => `${x},${y}`;

function corners(y: number) {
  return {
    t: [CX, y - HALF_H] as const,
    r: [CX + HALF_W, y] as const,
    b: [CX, y + HALF_H] as const,
    l: [CX - HALF_W, y] as const,
  };
}

/** Streets on the top tile: lines parallel to the tile's edges. */
function streets(y: number) {
  const { t, r, b, l } = corners(y);
  const mix = (p: readonly number[], q: readonly number[], s: number) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
  const lines: number[][] = [];
  for (const s of [0.3, 0.62]) {
    lines.push([...mix(l, b, s), ...mix(t, r, s)]);
    lines.push([...mix(t, l, s), ...mix(r, b, s)]);
  }
  return lines;
}

// Businesses on the top tile, as offsets from its center.
const DOTS = [[-62, -8], [44, -30], [70, 16], [-20, 34], [10, -48]];

export function MapStack({ className }: { className?: string }) {
  const top = TILES[TILES.length - 1].y;
  return (
    <svg viewBox="0 0 400 380" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pin-fill" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ff9a66" />
          <stop offset="0.55" stopColor="#ff5a1f" />
          <stop offset="1" stopColor="#c9400e" />
        </linearGradient>
        <radialGradient id="floor-shadow">
          <stop offset="0" stopColor="#7a3a14" stopOpacity="0.22" />
          <stop offset="1" stopColor="#7a3a14" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={CX} cy={300} rx={170} ry={50} fill="url(#floor-shadow)" />

      {TILES.map((tile) => {
        const { t, r, b, l } = corners(tile.y);
        return (
          <g key={tile.y} opacity={tile.opacity}>
            <polygon points={[pt(...l), pt(...b), pt(b[0], b[1] + THICK), pt(l[0], l[1] + THICK)].join(" ")} fill={tile.left} />
            <polygon points={[pt(...b), pt(...r), pt(r[0], r[1] + THICK), pt(b[0], b[1] + THICK)].join(" ")} fill={tile.right} />
            <polygon points={[pt(...t), pt(...r), pt(...b), pt(...l)].join(" ")} fill={tile.top} stroke="#fff" strokeOpacity="0.7" />
          </g>
        );
      })}

      {/* the map on the top tile */}
      {streets(top).map(([x1, y1, x2, y2]) => (
        <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ebe7de" strokeWidth={7} strokeLinecap="round" />
      ))}
      <ellipse cx={CX + 52} cy={top + 34} rx={26} ry={12} fill="#dce9f0" />
      {DOTS.map(([dx, dy]) => (
        <circle key={`${dx}-${dy}`} cx={CX + dx} cy={top + dy} r={4} fill="#ff5a1f" opacity={0.75} />
      ))}

      {/* the pin, bobbing above its shadow */}
      <ellipse cx={CX} cy={top + 2} rx={18} ry={6} fill="#7a3a14" opacity={0.25} className="pin-shadow" />
      <g className="pin-bob">
        <path
          d="M200 182c0 0-46-50-46-86a46 46 0 0 1 92 0c0 36-46 86-46 86z"
          fill="url(#pin-fill)"
        />
        <path d="M176 70c-6 6-9 14-9 22" stroke="#ffd9c6" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.8} />
        <circle cx={200} cy={96} r={17} fill="#fff" />
      </g>
    </svg>
  );
}
