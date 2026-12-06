import { CircleSlash, Code2, Layers, Mail, MailCheck, Map, MapPin, Phone, ServerCog, Star, UserRound } from "lucide-react";
import { Badge } from "@/components/motion/badge";
import { CardGroup, DataCard, Eyebrow, Split, Window } from "@/components/site/blocks";
import { GetKeyButton } from "@/components/site/get-key";
import { Hero, SetupBox } from "@/components/site/hero";
import { PriceCalculator } from "@/components/site/price-calculator";
import { PRICE, PUBLIC_URL, per1k } from "@/lib/catalog";

const GITHUB = "https://github.com/rjcuff/plek";

// Sample output. The businesses are made up and the emails are masked.
const SAMPLE = [
  { name: "Trinity Ridge Roofing", city: "Dallas", email: "office@trin•••.com", status: "valid" },
  { name: "Lakewood Roof & Gutter", city: "Dallas", email: "info@lake•••.com", status: "valid" },
  { name: "Oak Cliff Exteriors", city: "Dallas", email: "hello@oakc•••.com", status: "catch-all" },
  { name: "Bluebonnet Roofing Co.", city: "Garland", email: "bids@blue•••.com", status: "valid" },
  { name: "Elm Fork Restoration", city: "Irving", email: "", status: "" },
];

// Structured data so search engines can show plek as an app with a price.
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
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <Hero />

      <section id="data" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-20 pt-16 md:pb-28">
        <Eyebrow>The data · 5 sources · one call</Eyebrow>
        <div className="mt-12">
          <CardGroup title="Places">
            <DataCard logo="googlemaps" name="Google Maps places" note={`${per1k(PRICE.google)} / 1,000 · live`} />
            <DataCard icon={Map} name="Open map places" note={`${per1k(PRICE.open)} / 1,000 · 18M+ US`} />
            <DataCard icon={Star} name="Ratings and reviews" note="with Google Maps" />
            <DataCard icon={MapPin} name="Address, phone, website" note="on every place" />
          </CardGroup>
          <CardGroup title="Contacts">
            <DataCard icon={Mail} name="Emails from websites" note={`+${per1k(PRICE.email)} / 1,000 · when found`} />
            <DataCard icon={Phone} name="Phones and socials" note="included" />
            <DataCard icon={UserRound} name="Owner names" note="healthcare · NPI · free" />
            <DataCard icon={Code2} name="Website tech" note="WordPress, Calendly... · free" />
          </CardGroup>
          <CardGroup title="Checks">
            <DataCard icon={ServerCog} name="Mail-server check" note="free · before you pay" />
            <DataCard icon={MailCheck} name="Email verification" note={`+${per1k(PRICE.verify)} / 1,000`} />
            <DataCard icon={Layers} name="Duplicates merged" note="free" />
            <DataCard icon={CircleSlash} name="Failed calls" note="$0, always" />
          </CardGroup>
        </div>
        <div className="mt-10 flex justify-center">
          <a href="/catalog/" className="rounded-full border border-border-strong bg-card px-5 py-2.5 text-sm font-medium hover:border-foreground">
            See every source and price
          </a>
        </div>
      </section>

      <Split
        title="Rows, not tabs."
        body={
          <>
            Every place comes back in <b>one clean shape</b>, whichever source it came from. Leads add the emails, phones and
            social links from the business&apos;s own site, so your agent can <b>write straight to a CSV</b> or your CRM.
          </>
        }
        bullets={["same fields from every source", "duplicates merged", "JSON or CSV"]}
        panel={
          <Window title="leads.csv · roofers near Dallas, TX">
            <ul className="divide-y divide-border">
              {SAMPLE.map((row) => (
                <li key={row.name} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{row.name}</span>
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {row.city}, TX{row.email ? ` · ${row.email}` : ""}
                    </span>
                  </span>
                  {row.status ? (
                    <Badge variant={row.status === "valid" ? "success" : "warning"}>{row.status}</Badge>
                  ) : (
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">no email</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="border-t border-border px-4 py-2.5 font-mono text-[11px] text-muted-foreground">sample rows · businesses made up, emails masked</p>
          </Window>
        }
      />

      <Split
        id="pricing"
        flip
        title="No subscription. Pay per result."
        body={
          <>
            No seats and no monthly plan. Your balance is charged <b>fractions of a cent per result</b>, and the email price
            applies <b>only when an email is found</b>. Start with <b>$1 free</b>, then top up from $5.
          </>
        }
        bullets={["$1 free to start", "worst case reserved, rest refunded", "failed calls are free"]}
        panel={<PriceCalculator />}
      />

      <Split
        id="open-source"
        title="Open source, built with the community."
        body={
          <>
            Every line that touches your data and your balance is <b>on GitHub</b>. Run it yourself for free on the open map
            data, or use the hosted version and skip the setup. <b>New sources, cities and agent integrations</b> come from
            the people using it.
          </>
        }
        bullets={["read every line", "self-host free", "ideas and pull requests welcome"]}
        panel={
          <Window title="terminal">
            <pre className="overflow-x-auto px-5 py-5 font-mono text-[13px] leading-7">
              <span className="text-muted-foreground">$ </span>git clone {GITHUB.replace("https://", "")}
              {"\n"}
              <span className="text-muted-foreground">$ </span>python scripts/download_overture.py --out data
              {"\n"}
              <span className="text-muted-foreground">$ </span>uvicorn plek.main:app
              {"\n"}
              <span className="text-success">✓ plek running on localhost:8000</span>
            </pre>
          </Window>
        }
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={GITHUB} className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background hover:bg-foreground/90">
            Star on GitHub
          </a>
          <a href={`${GITHUB}/issues/new`} className="rounded-full border border-border-strong bg-card px-5 py-2.5 text-sm font-medium hover:border-foreground">
            Suggest a feature
          </a>
        </div>
      </Split>

      <section className="bg-foreground px-5 py-20 text-background md:py-28">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-4xl font-medium tracking-tight text-balance md:text-5xl">Give your agent local leads.</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-background/60">
            One line in your agent, and it can find the businesses, read their sites and hand back clean rows, with a bill you
            can read.
          </p>
          <SetupBox className="mt-10" />
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <GetKeyButton size="lg" className="bg-background text-foreground hover:bg-background/90">
              Get a free key
            </GetKeyButton>
            <a href={GITHUB} className="rounded-full border border-white/20 px-6 py-3 text-[15px] font-medium hover:border-white/50">
              GitHub
            </a>
          </div>
          <p className="mt-12 flex flex-wrap justify-center gap-x-8 gap-y-2 font-mono text-xs text-background/50">
            <span><b className="font-medium text-background">open source</b> · FSL-1.1</span>
            <span><b className="font-medium text-background">18M+</b> US places</span>
            <span><b className="font-medium text-background">pay per result</b> · no seats</span>
          </p>
        </div>
      </section>
    </>
  );
}
