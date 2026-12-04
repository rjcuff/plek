// A flat, printed-style street map: blocks, a river, a park, and orange pins
// where businesses are. Decoration only; it's drawn from fixed numbers so it
// looks the same on every visit.

const AVENUES = [40, 128, 216, 304, 392, 480, 568];
const STREETS = [36, 104, 172, 240, 308, 376];
const PINS: [number, number][] = [
  [16, 70], [16, 274], [584, 138], [584, 342], [84, 20], [262, 20], [438, 20], [128, 400], [350, 404], [524, 400],
];

export function StreetMap({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
      <rect width="600" height="420" fill="var(--card)" />
      {/* park and river first, roads on top */}
      <rect x="300" y="44" width="128" height="120" rx="6" fill="var(--map-park)" />
      <path d="M-10 330 C 120 300, 180 400, 320 372 S 520 300, 620 336 L 620 430 L -10 430 Z" fill="var(--map-water)" />
      {AVENUES.map((x) => (
        <line key={`a${x}`} x1={x} y1={0} x2={x} y2={420} stroke="var(--map-road)" strokeWidth={x === 304 ? 14 : 8} />
      ))}
      {STREETS.map((y) => (
        <line key={`s${y}`} x1={0} y1={y} x2={600} y2={y} stroke="var(--map-road)" strokeWidth={y === 172 ? 14 : 8} />
      ))}
      <line x1={0} y1={420} x2={600} y2={0} stroke="var(--map-road)" strokeWidth={11} />
      {PINS.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={9} fill="var(--accent)" opacity={0.14} />
          <circle cx={x} cy={y} r={4.5} fill="var(--accent)" />
        </g>
      ))}
    </svg>
  );
}
