import { BadgeCheck, CalendarClock, Gauge, Globe, MailCheck, Map, ShieldCheck, Stethoscope, Store, type LucideIcon } from "lucide-react";
import { connectors, type Source } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Sources without a logo we can show get a plain icon. The names match catalog.py.
export const ICONS: Record<string, LucideIcon> = {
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
    <div className="flex flex-col">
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

/** Every connector, grouped. */
export function ConnectorGrid({ detailed = false }: { detailed?: boolean }) {
  return (
    <div className="grid gap-16 px-6 py-10 md:px-14">
      {GROUPS.map((group) => {
        const items = connectors.filter((c) => c.group === group);
        if (!items.length) return null;
        return (
          <div key={group} className="grid gap-8 lg:grid-cols-6">
            <div className="lg:col-span-1">
              <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{group}</h3>
              <p className="mt-1 text-sm">{GROUP_NOTES[group]}</p>
            </div>
            <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-3">
              {items.map((connector) => (
                <ConnectorCell key={connector.name} connector={connector} detailed={detailed} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** "+$3 / 1K, only when an email is found" -> "+$3 / 1K"; "free with leads" -> "free". */
function shortPrice(connector: Source): string {
  if (connector.status === "soon") return "soon";
  if (connector.price.startsWith("free")) return "free";
  return connector.price.split(",")[0].replace(/ (places|businesses|emails)$/, "");
}

/** The first logo, or the icon, at list size. */
export function SmallMark({ connector }: { connector: Source }) {
  const Icon = ICONS[connector.icon];
  const logo = connector.logos[0];
  return (
    <span className="grid h-4 w-4 shrink-0 place-items-center">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/logos/${logo}.svg`} alt="" className="h-4 w-4" loading="lazy" />
      ) : Icon ? (
        <Icon className="h-4 w-4" strokeWidth={1.7} />
      ) : null}
    </span>
  );
}

/** The home page version: one card per group, a short list in each. */
export function ConnectorCards() {
  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-6 sm:grid-cols-2 lg:grid-cols-4">
      {GROUPS.map((group) => (
        <div key={group} className="rounded-2xl border border-border bg-card p-5">
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{group}</h3>
          <p className="mt-1 text-sm font-medium">{GROUP_NOTES[group]}</p>
          <ul className="mt-5 grid gap-3">
            {connectors
              .filter((c) => c.group === group)
              .map((c) => {
                const price = shortPrice(c);
                return (
                  <li key={c.name} className={cn("flex items-center gap-3", c.status === "soon" && "opacity-50")}>
                    <SmallMark connector={c} />
                    <span className="min-w-0 flex-1 text-sm">{c.name}</span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px]",
                        price === "free" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {price}
                    </span>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** A connector's price as [amount, unit]: ["$2", "/1k places"], ["free", ""], ["soon", ""]. */
export function priceParts(connector: Source): [string, string] {
  if (connector.status === "soon") return ["soon", ""];
  if (connector.price.startsWith("free")) return ["free", ""];
  const match = connector.price.match(/^(\+?\$[\d.]+) \/ 1K(,)?(?: (\w+))?/);
  if (!match) return [connector.price, ""];
  // "businesses" reads as rows; an email add-on reads as emails.
  const unit = match[2] ? "emails" : match[3] === "businesses" ? "rows" : (match[3] ?? "");
  return [match[1], `/1k ${unit}`.trim()];
}
