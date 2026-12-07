import { BadgeCheck, CalendarClock, Gauge, Globe, KeyRound, Map, MailCheck, ShieldCheck, Smartphone, Stethoscope, Store, UserRound, type LucideIcon } from "lucide-react";

// treg's hero diagram, drawn as one SVG so it scales with the canvas: your agent, one key, plek,
// then curves fanning out to rows of connectors. Coordinates are in the 1280 x 719 hero box.

type Tile = { logo?: string; icon?: LucideIcon; text?: string; dim?: boolean };
type Row = { label: string; color: string; tiles: Tile[] };

export const ROWS: Row[] = [
  { label: "Places", color: "#5b8def", tiles: [{ logo: "googlemaps" }, { icon: Map }, { logo: "foursquare", dim: true }] },
  { label: "Websites", color: "#a78bfa", tiles: [{ icon: Globe }, { logo: "wordpress" }, { logo: "wix" }, { logo: "shopify" }, { logo: "calendly" }] },
  { label: "Social", color: "#ec4899", tiles: [{ logo: "facebook" }, { logo: "instagram" }, { logo: "youtube" }, { logo: "tiktok" }] },
  { label: "Owners", color: "#f59e0b", tiles: [{ icon: Stethoscope }, { icon: BadgeCheck }, { icon: UserRound }] },
  { label: "Site health", color: "#14b8a6", tiles: [{ icon: Gauge }, { icon: ShieldCheck }, { icon: Smartphone }, { icon: CalendarClock }, { icon: MailCheck }] },
  { label: "New openings", color: "#e8551f", tiles: [{ icon: Store }, { text: "LA" }, { text: "SF" }, { text: "CHI" }] },
];

const CY = 559; // the line through agent, key and plek
const PLEK_X = 520;
const ROW_Y = (i: number) => 84 + i * 104;
const DOT_X = 820;
const TILE_X = 1000;

function TileMark({ tile, x, y }: { tile: Tile; x: number; y: number }) {
  const Icon = tile.icon;
  return (
    <g opacity={tile.dim ? 0.45 : 1}>
      <rect x={x} y={y} width={44} height={44} rx={11} fill="#fff" stroke="rgb(16 17 15 / 0.1)" filter="url(#tile-shadow)" />
      {tile.logo ? <image href={`/logos/${tile.logo}.svg`} x={x + 11} y={y + 11} width={22} height={22} /> : null}
      {Icon ? <Icon x={x + 11} y={y + 11} width={22} height={22} strokeWidth={1.7} color="#10110f" /> : null}
      {tile.text ? (
        <text x={x + 22} y={y + 26.5} textAnchor="middle" fontFamily="var(--font-geist-mono)" fontSize={12} fontWeight={500} fill="#10110f">
          {tile.text}
        </text>
      ) : null}
    </g>
  );
}

/** Desktop: the full diagram. agentLogo is the agent shown on the left; it changes with the role. */
export function HeroDiagram({ agentLogo }: { agentLogo: string }) {
  return (
    <svg viewBox="0 0 1280 719" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <filter id="tile-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#10110f" floodOpacity="0.07" />
        </filter>
        <filter id="node-shadow" x="-40%" y="-40%" width="180%" height="190%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#10110f" floodOpacity="0.1" />
        </filter>
      </defs>

      {/* agent -> plek */}
      <path d={`M166 ${CY}H${PLEK_X - 72}`} stroke="rgb(16 17 15 / 0.14)" strokeWidth={1} fill="none" />
      <path d={`M166 ${CY}H${PLEK_X - 72}`} stroke="var(--accent)" strokeWidth={1.5} fill="none" className="hero-flow" />

      {/* plek -> each row */}
      {ROWS.map((row, i) => {
        const d = `M${PLEK_X + 72} ${CY}C${PLEK_X + 192} ${CY},${PLEK_X + 170} ${ROW_Y(i)},${DOT_X - 13} ${ROW_Y(i)}`;
        return (
          <g key={row.label}>
            <path d={d} stroke="rgb(16 17 15 / 0.14)" strokeWidth={1} fill="none" />
            <path d={d} stroke={row.color} strokeWidth={1.5} fill="none" className="hero-flow" style={{ animationDelay: `${i * -0.45}s` }} />
          </g>
        );
      })}

      {/* your agent */}
      <circle cx={119} cy={CY} r={46} fill="#fff" stroke="rgb(16 17 15 / 0.1)" filter="url(#node-shadow)" />
      <image key={agentLogo} href={`/logos/${agentLogo}.svg`} x={119 - 18} y={CY - 18} width={36} height={36} className="swap-in" />
      <text x={119} y={CY + 72} textAnchor="middle" fontSize={14} fontWeight={500} fill="#10110f">
        Your agent
      </text>
      <text x={119} y={CY + 93} textAnchor="middle" fontFamily="var(--font-geist-mono)" fontSize={10.5} letterSpacing="0.14em" fill="rgb(16 17 15 / 0.45)">
        ANY AGENT
      </text>

      {/* one key */}
      <g transform={`translate(${(166 + PLEK_X - 72) / 2 - 46} ${CY - 12})`}>
        <rect width={92} height={24} rx={5} fill="#fff8f3" stroke="rgb(232 85 31 / 0.45)" />
        <KeyRound x={9} y={6} width={12} height={12} color="var(--accent)" strokeWidth={2} />
        <text x={27} y={16} fontFamily="var(--font-geist-mono)" fontSize={10.5} letterSpacing="0.14em" fill="var(--accent)">
          ONE KEY
        </text>
      </g>

      {/* plek, in rings */}
      {[118, 104].map((r) => (
        <circle key={r} cx={PLEK_X} cy={CY} r={r} fill="none" stroke="rgb(232 85 31 / 0.12)" />
      ))}
      <circle cx={PLEK_X} cy={CY} r={86} fill="none" stroke="rgb(232 85 31 / 0.3)" strokeDasharray="3 4" />
      <circle cx={PLEK_X} cy={CY} r={72} fill="#fff" stroke="var(--accent)" filter="url(#node-shadow)" />
      {/* The plek mark (same drawing as components/site/logo.tsx), 76px. */}
      <g transform={`translate(${PLEK_X - 38} ${CY - 38}) scale(${76 / 32})`}>
        <rect width="32" height="32" rx="8" fill="#10110f" />
        <path d="M10 26V13.5a6.5 6.5 0 1 1 6.5 6.5H13" fill="none" stroke="#fbfbf8" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16.5" cy="13.5" r="2.6" fill="var(--accent)" />
      </g>
      <text x={PLEK_X} y={CY + 150} textAnchor="middle" fontFamily="var(--font-geist-pixel)" fontSize={28} fill="#10110f">
        plek
      </text>

      {/* the rows */}
      {ROWS.map((row, i) => (
        <g key={row.label}>
          <rect x={DOT_X - 5} y={ROW_Y(i) - 5} width={10} height={10} rx={2.5} fill={row.color} />
          <text x={DOT_X + 17} y={ROW_Y(i) + 8} fontSize={24} letterSpacing="-0.02em" fill="#10110f">
            {row.label}
          </text>
          {row.tiles.map((tile, j) => (
            <TileMark key={j} tile={tile} x={TILE_X + j * 52} y={ROW_Y(i) - 22} />
          ))}
        </g>
      ))}
    </svg>
  );
}
