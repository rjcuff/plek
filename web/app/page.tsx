import { ArrowRight, ArrowUpRight, Braces, FileCode2, FileSpreadsheet, FileText, Plug, SquareTerminal, Timer, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Accent, Band, Footnote, Title } from "@/components/home/band";
import { Jobs } from "@/components/home/jobs";
import { GROUP_NOTES, GROUPS, SmallMark, priceParts } from "@/components/site/connectors";
import { Mark } from "@/components/site/logo";
import { Hero, HeroButtons } from "@/components/site/hero";
import { PRICE, PUBLIC_URL, connectors } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Prices come from the catalog, so they match what the API charges.
// Four decimals, trailing zero dropped down to three: 2000 -> "$0.002", 3500 -> "$0.0035", 500 -> "$0.0005".
const each = (micro: number) => `$${(micro / 1_000_000).toFixed(4).replace(/(\.\d{3})0$/, "$1")}`;
const LEAD = PRICE.google + PRICE.email;
const OPEN_LEAD = PRICE.open + PRICE.email;

// Other tools, per 1,000 rows, from /compare (checked December 2026).
const STACK: [string, string, string][] = [
  ["Outscraper", "O", "~$10 /1k with emails"],
  ["Apify actors", "A", "$1.50–$7 /1k + plan"],
  ["Clay", "C", "monthly plan + credits"],
  ["Google Places API", "G", "~$32 /1k"],
];

const RECEIPT: [string, string, string][] = [
  ["leads.find", "Google Maps", each(PRICE.google)],
  ["website.emails", "plekbot", `+${each(PRICE.email)}`],
  ["owner.npi", "NPI Registry", "free"],
  ["license.texas", "TDLR", "free"],
  ["site.health", "plekbot", "free"],
];

// Use cases: the first five on dark panels, the next five on light, like a gallery.
const CASES: { title: string; panel: string; ask: string; price: string; href: string }[] = [
  { title: "Cold email leads", panel: "Roofer leads", ask: "every roofer in Dallas with an email", price: `${each(LEAD)} / lead`, href: "/guides/lead-list-with-claude-code/" },
  { title: "Web design clients", panel: "Redesign finder", ask: "plumbers in Phoenix with old, non-mobile sites", price: `${each(LEAD)} / lead`, href: "/guides/find-businesses-with-outdated-websites/" },
  { title: "New openings", panel: "New business feed", ask: "restaurants that opened in SF this month", price: `${each(PRICE.open)} / business`, href: "/connectors/" },
  { title: "License checks", panel: "Texas licenses", ask: "Dallas electricians with expiring licenses", price: `${each(LEAD)} / lead`, href: "/guides/texas-contractor-license-lookup/" },
  { title: "Practice owners", panel: "Owner finder", ask: "dentists in Austin with the owner's name", price: `${each(OPEN_LEAD)} / lead`, href: "/use-cases/" },
  { title: "No-website list", panel: "No website", ask: "hair salons in Tampa with no website at all", price: `${each(PRICE.google)} / place`, href: "/use-cases/" },
  { title: "Local SEO audit", panel: "Rank audit", ask: "the weakest coffee shops near downtown Austin", price: `${each(PRICE.google)} / place`, href: "/use-cases/" },
  { title: "Market sizing", panel: "Market map", ask: "gyms in every Phoenix-area city", price: `${each(PRICE.open)} / place`, href: "/use-cases/" },
  { title: "Booking gaps", panel: "Booking gaps", ask: "Chicago salons with no booking tool", price: `${each(OPEN_LEAD)} / lead`, href: "/use-cases/" },
  { title: "Recruiting", panel: "Clinic list", ask: "dental clinics in Denver with an email", price: `${each(OPEN_LEAD)} / lead`, href: "/use-cases/" },
];

// Each agent once, then the ways in. Twelve fills two rows of six.
const AGENTS: { name: string; logo?: string; icon?: LucideIcon }[] = [
  { name: "Claude", logo: "claude" },
  { name: "ChatGPT", logo: "chatgpt" },
  { name: "Cursor", logo: "cursor" },
  { name: "Grok", logo: "grok" },
  { name: "OpenClaw", logo: "openclaw" },
  { name: "Any MCP client", icon: Plug },
  { name: "CLI", icon: SquareTerminal },
  { name: "REST API", icon: Braces },
  { name: "llms.txt", icon: FileText },
  { name: "skill.md", icon: FileCode2 },
  { name: "CSV export", icon: FileSpreadsheet },
  { name: "Background jobs", icon: Timer },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "plek",
  url: PUBLIC_URL,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  description: "Local business leads for AI agents. Places, emails, owners and signals, paid per result.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Pay per result, no subscription" },
};

/** A small rounded square holding a logo or icon. */
function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-md border border-border bg-card", className)}>{children}</span>;
}

/** A row in the "safe by default" panels: label on the left, value on the right. */
function Fact({ label, value, tone }: { label: string; value: string; tone?: "accent" | "muted" }) {
  return (
    <div className="flex items-center justify-between gap-4 px-3.5 py-3 text-sm">
      <span>{label}</span>
      <span className={cn("text-right font-mono text-[12px]", tone === "accent" ? "text-accent" : "text-foreground/50")}>{value}</span>
    </div>
  );
}

export default function Home() {
  const live = connectors.filter((c) => c.status === "live").length;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <Hero />

      {/* Connectors: one row per group, three across. */}
      <Band id="connectors" tone="alt">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Title>
            <Accent pixel>{live}</Accent> data connectors
          </Title>
          <Link href="/connectors/" className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-medium hover:border-border-strong">
            View all connectors <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-14 border-b border-border">
          {GROUPS.map((group) => {
            const items = connectors.filter((c) => c.group === group);
            return (
              <div key={group} className="grid gap-6 border-t border-border py-8 lg:grid-cols-[260px_1fr]">
                <div>
                  <h3 className="text-[22px] tracking-[-0.02em]">{GROUP_NOTES[group]}</h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-foreground/45">
                    {group} · {items.length} {items.length === 1 ? "connector" : "connectors"}
                  </p>
                </div>
                <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((c) => {
                    const [amount, unit] = priceParts(c);
                    return (
                      <li key={c.name} className={cn("flex items-center gap-3", c.status === "soon" && "opacity-50")}>
                        <Chip>
                          <SmallMark connector={c} />
                        </Chip>
                        <span className="min-w-0 flex-1 text-[15px]">{c.name}</span>
                        <span className="shrink-0 font-mono text-[12.5px]">
                          <span className={amount === "soon" ? "text-foreground/45" : "text-accent"}>{amount}</span>
                          {unit ? <span className="text-foreground/45"> {unit}</span> : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </Band>

      {/* Pricing: the usual stack crossed out, then a receipt. */}
      <Band id="pricing">
        <Title>
          No subscription, pay per result
          <br />
          <Accent>
            <span className="font-pixel">{connectors.filter((c) => c.price.startsWith("free")).length}</span> free connectors
          </Accent>
        </Title>
        <div className="dot-grid relative mt-14 grid overflow-hidden rounded-2xl border border-border bg-background md:grid-cols-2">
          <div className="p-7 md:p-8">
            <h3 className="text-[20px] font-medium tracking-[-0.02em]">No scraper stack</h3>
            <div className="mx-auto mb-4 mt-12 max-w-[470px] rounded-xl border border-border bg-card px-4 shadow-[0_20px_40px_-24px_rgb(16_17_15/0.25)]">
              {STACK.map(([name, letter, price]) => (
                <div key={name} className="flex items-center gap-3 border-b border-border py-3.5 last:border-b-0">
                  <Chip className="font-mono text-[12px] font-medium">{letter}</Chip>
                  <span className="flex-1 text-[15px]">{name}</span>
                  <span className="text-right font-mono text-[12px] text-foreground/45 line-through decoration-foreground/60 sm:text-[13px]">{price}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative border-t border-border p-7 md:border-l md:border-t-0 md:p-8">
            <span className="absolute left-0 top-1/2 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-border bg-card md:grid">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
            <h3 className="text-[20px] font-medium tracking-[-0.02em]">Pay per result</h3>
            <div className="receipt-edge mx-auto mb-4 mt-12 max-w-[470px] -rotate-1 bg-card px-5 pt-5 shadow-[0_20px_40px_-24px_rgb(16_17_15/0.3)]">
              <div className="flex justify-between font-mono text-[10.5px] uppercase tracking-[0.12em] text-foreground/45">
                <span>Call</span>
                <span>Price</span>
              </div>
              {RECEIPT.map(([call, source, price]) => (
                <div key={call} className="mt-3 flex items-baseline gap-2 font-mono text-[12.5px]">
                  <span className="font-medium">{call}</span>
                  <span className="text-foreground/45">{source}</span>
                  <span className="ml-auto">{price}</span>
                </div>
              ))}
              <div className="mt-4 flex items-end justify-between border-t border-dashed border-border-strong pb-5 pt-3">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-foreground/45">One lead</span>
                <span className="font-pixel text-[26px]">{each(LEAD)}</span>
              </div>
            </div>
          </div>
        </div>
        <Footnote>Other prices per 1,000 rows from each vendor&apos;s pricing page, checked December 2026 (see Compare). plek prices: live catalog.</Footnote>

        <div className="mt-24 text-center">
          <p className="font-pixel text-[clamp(34px,4.4vw,56px)] tracking-[-0.02em]">
            $0 <Accent>for failed calls.</Accent>
          </p>
          <div className="mx-auto mt-8 max-w-[620px] rounded-2xl bg-[#1b1c1a] px-5 py-4 text-left font-mono text-[13.5px] text-white shadow-[0_20px_40px_-20px_rgb(16_17_15/0.5)]">
            <span className="text-accent">$</span> places × {each(PRICE.google)} <span className="text-accent">+ emails found × {each(PRICE.email)}</span> = your price
            <span className="ml-1 inline-block h-[1.05em] w-2 translate-y-[3px] bg-accent" />
          </div>
          <p className="mt-5 font-mono text-[12px] text-foreground/45">› $1 free to start · top up from $5 · credit never expires</p>
        </div>
      </Band>

      {/* Use cases: a gallery of small cards. */}
      <Band tone="alt">
        <Title>
          Unlimited <Accent>use cases</Accent>
        </Title>
        <ul className="mt-14 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-5">
          {CASES.map((c, i) => {
            const dark = i < 5;
            return (
              <li key={c.title}>
                <Link href={c.href} className="group block">
                  <div
                    className={cn(
                      "relative grid aspect-[4/3] place-items-center sm:aspect-[16/9] overflow-hidden rounded-xl border px-3 text-center",
                      dark ? "border-black bg-[#141513] text-white" : "border-border bg-card",
                    )}
                  >
                    <div aria-hidden className={cn("dot-grid absolute inset-0", dark ? "opacity-20 invert" : "opacity-60")} />
                    <span className="relative text-[clamp(15px,1.5vw,21px)] font-normal tracking-[-0.03em]">
                      <span className={cn("mb-1 flex items-center justify-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em]", dark ? "text-white/50" : "text-foreground/45")}>
                        <Mark className="h-2.5 w-2.5" /> plek
                      </span>
                      {c.panel}
                    </span>
                    <span className={cn("absolute bottom-2 left-2 rounded-md px-1.5 py-0.5 font-mono text-[10.5px]", dark ? "bg-white/10 text-accent" : "border border-border bg-background text-accent")}>
                      {c.price}
                    </span>
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <h3 className="text-[16px] font-medium tracking-[-0.01em]">{c.title}</h3>
                    <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-foreground/45 transition-colors group-hover:text-foreground" />
                  </div>
                  <p className="mt-1 font-mono text-[11.5px] leading-[1.5] text-foreground/50">› {c.ask}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </Band>

      {/* Jobs: pick one, see the rows it brings back. */}
      <Band>
        <Title>
          Every job,
          <br />
          <Accent>one call</Accent>
        </Title>
        <Jobs />
      </Band>

      {/* Safe by default: three panels and the commands under them. */}
      <Band tone="alt">
        <Title>
          Safe <Accent>by default</Accent>
        </Title>
        <div className="mt-14 overflow-hidden rounded-2xl border border-border bg-card">
          <div className="grid md:grid-cols-3">
            <div className="border-b border-border p-7 md:border-b-0 md:border-r">
              <h3 className="text-[20px] font-medium tracking-[-0.02em]">Keys never stored</h3>
              <div className="mt-6 flex items-center justify-between rounded-xl border border-border px-3.5 py-3 text-sm">
                Key text saved
                <span className="flex items-center gap-2 font-mono text-[12px] text-foreground/50">
                  off
                  <span className="relative h-5 w-9 rounded-full bg-foreground/15">
                    <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow" />
                  </span>
                </span>
              </div>
              <div className="mt-2.5 divide-y divide-border rounded-xl border border-border">
                <Fact label="Stored" value="SHA-256 fingerprint" />
                <Fact label="Sent" value="by email, once" />
                <Fact label="Leaked key" value="plek rotate" tone="accent" />
                <Fact label="Cards" value="Stripe only" />
              </div>
            </div>
            <div className="border-b border-border p-7 md:border-b-0 md:border-r">
              <h3 className="text-[20px] font-medium tracking-[-0.02em]">Spend control</h3>
              <div className="mt-6 divide-y divide-border rounded-xl border border-border">
                <Fact label="Worst case" value="reserved first" />
                <Fact label="Unused part" value="refunded" tone="accent" />
                <Fact label="Failed calls" value="$0" tone="accent" />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5 rounded-xl border border-border p-3">
                {["60 calls / min", "700 rows / call", "100 rows on free credit"].map((chip) => (
                  <span key={chip} className="rounded-md border border-border px-2 py-1 font-mono text-[11px] text-foreground/60">
                    {chip}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-7">
              <h3 className="text-[20px] font-medium tracking-[-0.02em]">Polite crawling</h3>
              <div className="mt-6 rounded-xl border border-accent/30 bg-accent/[0.06] px-3.5 py-3 font-mono text-[12px] text-accent">
                User-Agent: plekbot (+useplek.com/bot/)
              </div>
              <div className="mt-2.5 divide-y divide-border rounded-xl border border-border">
                <Fact label="robots.txt" value="always read first" />
                <Fact label="Pages per site" value="a handful" />
                <Fact label="Opt out" value="two lines, any time" tone="accent" />
              </div>
            </div>
          </div>
          <pre className="overflow-x-auto bg-[#111210] px-7 py-6 font-mono text-[12.5px] leading-7 text-white/85">
            <span className="text-white/40">$ </span>plek leads <span className="text-accent">&quot;roofer&quot;</span> --near <span className="text-accent">&quot;Dallas, TX&quot;</span> --limit 100 --csv leads.csv
            {"\n"}
            <span className="text-white/40">$ </span>plek balance
            {"\n"}
            <span className="text-white/40">$ </span>plek rotate <span className="text-white/40"># new key by email, old ones stop working</span>
            {"\n\n"}
            <span className="text-white/40">$ </span>curl <span className="text-accent">&quot;https://useplek.com/v1/leads?q=roofer&amp;near=Dallas,+TX&amp;limit=50&quot;</span> -H <span className="text-accent">&quot;X-Plek-Token: $PLEK_TOKEN&quot;</span>
          </pre>
        </div>
      </Band>

      {/* Works with: a plain grid of agents and ways in. */}
      <Band>
        <Title>
          Works in <Accent>any agent</Accent>
        </Title>
        <ul className="mt-14 grid grid-cols-2 border-t border-border sm:grid-cols-3 lg:grid-cols-6">
          {AGENTS.map(({ name, logo, icon: Icon }) => (
            <li key={name} className="flex items-center gap-3 border-b border-border py-5 text-[17px]">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/logos/${logo}.svg`} alt="" className="h-6 w-6" />
              ) : Icon ? (
                <Icon className="h-6 w-6" strokeWidth={1.6} />
              ) : null}
              {name}
            </li>
          ))}
        </ul>
      </Band>

      {/* Closing call to action, on dark. */}
      <section className="bleed bg-night text-white">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-12 border-x border-white/10 px-6 py-24 md:flex-row md:items-center md:px-12 md:py-28">
          <div>
            <h2 className="text-[clamp(52px,6.4vw,92px)] font-normal leading-[0.98] tracking-[-0.045em]">
              One key
              <br />
              <span className="text-accent">for local leads.</span>
            </h2>
            <div className="mt-10">
              <HeroButtons dark />
            </div>
          </div>
          <div className="grid h-[200px] w-[200px] shrink-0 place-items-center rounded-full border border-accent/40">
            <Mark className="h-[120px] w-[120px] [&_rect]:fill-[#000] [&_path]:stroke-white" />
          </div>
        </div>
      </section>
    </>
  );
}
