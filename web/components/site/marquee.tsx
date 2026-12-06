import { Building2, Globe, Map, MailCheck, Stethoscope, Terminal } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// What plek works with and pulls from, sliding slowly by.
const ITEMS: { name: string; logo?: string; icon?: LucideIcon }[] = [
  { name: "Claude", logo: "claude" },
  { name: "Google Maps", logo: "googlemaps" },
  { name: "ChatGPT", logo: "chatgpt" },
  { name: "Overture Maps", icon: Map },
  { name: "Cursor", logo: "cursor" },
  { name: "Business websites", icon: Globe },
  { name: "Grok", logo: "grok" },
  { name: "NPI Registry", icon: Stethoscope },
  { name: "OpenClaw", logo: "openclaw" },
  { name: "Email checks", icon: MailCheck },
  { name: "Any MCP client", icon: Terminal },
  { name: "18M+ US places", icon: Building2 },
];

function Pill({ name, logo, icon: Icon }: (typeof ITEMS)[number]) {
  return (
    <li className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-medium">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/logos/${logo}.svg`} alt="" className="h-4 w-4" />
      ) : Icon ? (
        <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.8} />
      ) : null}
      {name}
    </li>
  );
}

export function Marquee() {
  return (
    <div className="marquee-mask relative overflow-hidden py-2" aria-label="Works with Claude, ChatGPT, Cursor, Grok and any MCP client">
      {/* Two copies side by side; the strip slides by exactly one copy and starts over. */}
      <div className="marquee flex w-max gap-3">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex gap-3">
            {ITEMS.map((item) => (
              <Pill key={item.name} {...item} />
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
