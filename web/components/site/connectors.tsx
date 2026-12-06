import { BadgeCheck, CalendarClock, Gauge, Globe, MailCheck, Map, ShieldCheck, Stethoscope, Store, type LucideIcon } from "lucide-react";
import { connectors, type Source } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Sources without a logo we can show get a plain icon. The names match catalog.py.
const ICONS: Record<string, LucideIcon> = {
  map: Map,
  globe: Globe,
  stethoscope: Stethoscope,
  "badge-check": BadgeCheck,
  gauge: Gauge,
  "calendar-clock": CalendarClock,
  "mail-check": MailCheck,
  store: Store,
  "shield-check": ShieldCheck,
};

export const GROUPS = ["Places", "Contacts", "Signals", "Triggers"] as const;
export const GROUP_NOTES: Record<string, string> = {
  Places: "Who's out there",
  Contacts: "Who to reach",
  Signals: "What to pitch",
  Triggers: "Why now",
};

/** A connector's logos (in brand color) or its icon. */
export function ConnectorMark({ connector, className }: { connector: Source; className?: string }) {
  const Icon = ICONS[connector.icon];
  return (
    <span className={cn("flex h-8 items-center gap-1.5", connector.status === "soon" && "opacity-50", className)}>
      {connector.logos.length ? (
        connector.logos.map((logo) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={logo} src={`/logos/${logo}.svg`} alt="" className="h-6 w-6" loading="lazy" />
        ))
      ) : Icon ? (
        <Icon className="h-6 w-6" strokeWidth={1.6} />
      ) : null}
    </span>
  );
}

/** One connector as a cell: mark, name, what it adds, price. */
export function ConnectorCell({ connector, detailed = false }: { connector: Source; detailed?: boolean }) {
  return (
    <div className="flex flex-col bg-background p-6 md:p-7" data-reveal>
      <div className="flex items-start justify-between gap-3">
        <ConnectorMark connector={connector} />
        {connector.status === "soon" ? (
          <span className="rounded-full border border-dashed border-border-strong px-2 py-0.5 font-mono text-[10px] text-muted-foreground">soon</span>
        ) : null}
      </div>
      <h3 className="mt-4 font-medium">{connector.name}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-6 text-muted-foreground">{connector.what}</p>
      {connector.price ? <p className="mt-4 font-mono text-xs">{connector.price}</p> : null}
      {detailed ? (
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {connector.license}
          {connector.url ? (
            <>
              {" · "}
              <a className="link underline underline-offset-2" href={connector.url} rel="noopener">
                source
              </a>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/** Every connector, grouped, on hairlines. */
export function ConnectorGrid({ detailed = false }: { detailed?: boolean }) {
  return (
    <div className="divide-y divide-border">
      {GROUPS.map((group) => {
        const items = connectors.filter((c) => c.group === group);
        if (!items.length) return null;
        return (
          <div key={group} className="grid grid-cols-1 lg:grid-cols-6" data-reveal-group>
            <div className="px-6 pb-2 pt-8 lg:col-span-1 lg:p-8">
              <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{group}</h3>
              <p className="mt-1 text-sm">{GROUP_NOTES[group]}</p>
            </div>
            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:col-span-5 lg:grid-cols-3 lg:border-l lg:border-border">
              {items.map((connector) => (
                <ConnectorCell key={connector.name} connector={connector} detailed={detailed} />
              ))}
              {/* Fill the last row so the hairline grid has no gaps. */}
              {Array.from({ length: (3 - (items.length % 3)) % 3 }, (_, i) => (
                <div key={i} className="hidden bg-background lg:block" />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
