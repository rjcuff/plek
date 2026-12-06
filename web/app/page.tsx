import { BadgeCheck, CircleSlash, Code2, Gauge, Globe, Layers, Mail, Map, MapPin, Phone, ServerCog, Star, Stethoscope, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Claim, SectionHeader, Split, Window } from "@/components/site/blocks";
import { GetKeyButton } from "@/components/site/get-key";
import { Hero, SetupBox } from "@/components/site/hero";
import { PriceCalculator } from "@/components/site/price-calculator";
import { Reveals } from "@/components/site/reveals";
import { PRICE, PUBLIC_URL, per1k } from "@/lib/catalog";

const GITHUB = "https://github.com/rjcuff/plek";

// The logo row: the agents plek works in, then where its data comes from.
const LOGOS: { name: string; logo?: string; icon?: LucideIcon }[] = [
  { name: "Claude", logo: "claude" },
  { name: "ChatGPT", logo: "chatgpt" },
  { name: "Cursor", logo: "cursor" },
  { name: "Grok", logo: "grok" },
  { name: "Google Maps", logo: "googlemaps" },
  { name: "Overture Maps", icon: Map },
  { name: "Business websites", icon: Globe },
  { name: "NPI Registry", icon: Stethoscope },
];

// What one call can return, grouped. The note is the price or where it comes from.
const DATA: { group: string; items: [LucideIcon, string, string][] }[] = [
  {
    group: "Places",
    items: [
      [MapPin, "Google Maps places", `${per1k(PRICE.google)} / 1,000, live`],
      [Map, "Open map places", `${per1k(PRICE.open)} / 1,000, 18M+ US`],
      [Star, "Ratings and reviews", "with Google Maps"],
      [Phone, "Address, phone, website", "when listed"],
    ],
  },
  {
    group: "Contacts",
    items: [
      [Mail, "Emails from websites", `+${per1k(PRICE.email)} / 1,000, only when found`],
      [Globe, "Social profiles", "Facebook, Instagram, LinkedIn..."],
      [UserRound, "Owner or manager", "healthcare, from the NPI Registry"],
      [BadgeCheck, "State licenses", "Texas trades: holder and expiry"],
      [Code2, "Website tech", "WordPress, Wix, Calendly, ad tags"],
      [Gauge, "Website health", "mobile, HTTPS, last updated, contact form"],
    ],
  },
  {
    group: "Checks",
    items: [
      [ServerCog, "Mail-server check", "free, drops dead emails first"],
      [Layers, "Duplicates removed", "free"],
      [CircleSlash, "Failed calls", "$0, always"],
    ],
  },
];

// One lead as your agent gets it. Made up, with the email masked.
const ROW: [string, string][] = [
  ["name", '"Trinity Ridge Roofing"'],
  ["address", '"4410 Ross Ave, Dallas, TX 75204"'],
  ["phone", '"(214) 555-0142"'],
  ["website", '"trinityridgeroofing.com"'],
  ["emails", '["office@trin•••.com"]'],
  ["socials", '{ "facebook": "…", "instagram": "…" }'],
  ["rating", "4.9  (312 reviews)"],
  ["tech", '["wordpress", "calendly"]'],
  ["site", '{ "mobile_ready": false, "copyright_year": 2019 }'],
];

const PRICES: [string, string][] = [
  ["Open map places", `${per1k(PRICE.open)} / 1,000`],
  ["Google Maps places", `${per1k(PRICE.google)} / 1,000`],
  ["Emails from websites", `+${per1k(PRICE.email)} / 1,000, only when found`],
  ["Failed calls", "$0"],
  ["To start", "$1 free, no card"],
  ["Top up", "from $5, no monthly plan"],
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "plek",
  url: PUBLIC_URL,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  description: "Local business data for AI agents. Places, emails, phones and social profiles, paid per result.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Pay per result, no subscription" },
};

export default function Home() {
  return (
    <div className="flex flex-col divide-y divide-border">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <Reveals />
      <Hero />

      {/* Full-bleed logo row, the label beside it rather than above. */}
      <section className="corners grid grid-cols-1 divide-y divide-border lg:grid-cols-6 lg:divide-y-0">
        <p className="inline-flex min-h-20 items-center justify-center px-8 text-center text-sm text-muted-foreground lg:col-span-2">
          Works in any agent. Pulls from open data, Google Maps and the business&apos;s own website.
        </p>
        <ul className="grid grid-cols-4 gap-px bg-border lg:col-span-4 lg:border-l lg:border-border">
          {LOGOS.map(({ name, logo, icon: Icon }) => (
            <li key={name} className="flex h-24 flex-col items-center justify-center gap-2 bg-background px-1 text-center md:h-32 md:gap-2.5">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/logos/${logo}.svg`} alt="" width={24} height={24} className="h-6 w-6" />
              ) : Icon ? (
                <Icon className="h-6 w-6" strokeWidth={1.6} />
              ) : null}
              <span className="text-[11px] font-medium leading-tight sm:text-sm">{name}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="data" className="corners scroll-mt-16">
        <SectionHeader
          pill="The data"
          title="Every source, one call."
          intro="One ask finds the places, reads each business's website, drops emails that can't receive mail, then hands back clean rows."
        />
        <Split
          claim={
            <Claim
              title="What comes back."
              body={
                <>
                  Every place arrives in <b>the same shape</b>, whichever source it came from, so your agent can write it straight
                  to <b>a CSV or your CRM</b>.
                </>
              }
              bullets={["same fields from every source", "JSON or CSV", "robots.txt respected"]}
            >
              <a href="/catalog/" className="text-sm font-medium underline underline-offset-4 hover:text-accent">
                Every source and price
              </a>
            </Claim>
          }
        >
          <div className="divide-y divide-border">
            {DATA.map(({ group, items }) => (
              <div key={group} className="p-8 md:p-10 lg:p-14" data-reveal-group>
                <h4 data-reveal className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{group}</h4>
                <ul className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
                  {items.map(([Icon, name, note]) => (
                    <li key={name} data-reveal className="flex gap-3.5">
                      <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.7} />
                      <span>
                        <span className="block text-sm font-medium">{name}</span>
                        <span className="mt-0.5 block font-mono text-xs text-muted-foreground">{note}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="p-8 md:p-10 lg:p-14" data-reveal-group>
              <h4 data-reveal className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">One row</h4>
              <Window title="leads.json · sample, email masked" className="mt-6" >
                <dl data-reveal className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 overflow-x-auto px-5 py-5 font-mono text-[13px]">
                  {ROW.map(([key, value]) => (
                    <div key={key} className="contents">
                      <dt className="text-muted-foreground">{key}</dt>
                      <dd className="truncate">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Window>
            </div>
          </div>
        </Split>
      </section>

      <section id="pricing" className="corners scroll-mt-16">
        <SectionHeader
          pill="Pricing"
          title="No subscription. Pay per result."
          intro="Fractions of a cent per result, charged to a balance. No seats, no monthly plan, and failed calls cost nothing."
        />
        <div className="grid grid-cols-1 md:grid-cols-6">
          <div className="p-8 md:col-span-3 md:p-10 lg:p-14" data-reveal-group>
            <h3 data-reveal className="text-3xl font-medium tracking-tighter lg:text-4xl">What it costs.</h3>
            <dl data-reveal className="mt-8 divide-y divide-border border-y border-border">
              {PRICES.map(([what, price]) => (
                <div key={what} className="flex items-baseline justify-between gap-6 py-3.5">
                  <dt className="text-sm">{what}</dt>
                  <dd className="text-right font-mono text-sm text-muted-foreground">{price}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="border-t border-border p-8 md:col-span-3 md:border-l md:border-t-0 md:p-10 lg:p-14" data-reveal-group>
            <h3 data-reveal className="text-3xl font-medium tracking-tighter lg:text-4xl">Try a number.</h3>
            <div data-reveal className="mt-8">
              <PriceCalculator />
            </div>
          </div>
        </div>
      </section>

      <section id="open-source" className="corners scroll-mt-16">
        <SectionHeader
          pill="Open source"
          title="Built in the open."
          intro="Every line that touches your data and your balance is on GitHub. Run it yourself on the open data, or use the hosted version."
        />
        <Split
          claim={
            <Claim
              title="Read it, run it, shape it."
              body={
                <>
                  Self-host for free, or skip the setup. <b>New sources, cities and agent integrations</b> come from the people
                  using it.
                </>
              }
              bullets={["FSL-1.1, Apache 2.0 after two years", "self-host free", "ideas and pull requests welcome"]}
            >
              <div className="flex flex-wrap gap-3">
                <a href={GITHUB} className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background hover:bg-foreground/90">
                  Star on GitHub
                </a>
                <a href={`${GITHUB}/issues/new`} className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium hover:border-foreground">
                  Suggest a feature
                </a>
              </div>
            </Claim>
          }
        >
          <div className="p-8 md:p-10 lg:p-14" data-reveal-group>
            <Window title="terminal" className="w-full">
              <pre data-reveal className="overflow-x-auto px-5 py-5 font-mono text-[13px] leading-7">
                <span className="text-muted-foreground">$ </span>git clone {GITHUB.replace("https://", "")}
                {"\n"}
                <span className="text-muted-foreground">$ </span>python scripts/download_overture.py --out data
                {"\n"}
                <span className="text-muted-foreground">$ </span>uvicorn plek.main:app
                {"\n"}
                <span className="text-success">✓ plek running on localhost:8000</span>
              </pre>
            </Window>
          </div>
        </Split>
      </section>

      {/* The one full-bleed effect on the page: the call to action. */}
      <section className="cta-glow relative isolate overflow-hidden bg-foreground px-6 py-20 text-background md:p-24">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center" data-reveal-group>
          <h2 data-reveal className="text-3xl font-medium tracking-tighter text-balance md:text-4xl lg:text-6xl">Give your agent local leads.</h2>
          <p data-reveal className="mt-5 max-w-lg text-base leading-7 text-background/60 text-balance">
            One line in your agent, and it finds the businesses, reads their sites and hands back clean rows, with a bill you can read.
          </p>
          <div data-reveal className="mt-10 w-full">
            <SetupBox />
          </div>
          <div data-reveal className="mt-6 flex flex-wrap justify-center gap-3">
            <GetKeyButton size="lg" className="bg-background text-foreground hover:bg-background/90">
              Get a free key
            </GetKeyButton>
            <a href={GITHUB} className="rounded-full border border-white/20 px-6 py-3 text-[15px] font-medium hover:border-white/50">
              GitHub
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
