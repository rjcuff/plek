import { Badge } from "@/components/motion/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/motion/table";
import { GetKeyButton } from "@/components/site/get-key";
import { Hero, SetupBox } from "@/components/site/hero";
import { PriceCalculator } from "@/components/site/price-calculator";
import { Section } from "@/components/site/section";
import { PRICE, PUBLIC_URL, per1k } from "@/lib/catalog";

// Sample output. The businesses are made up and the emails are masked.
const SAMPLE = [
  { name: "Trinity Ridge Roofing", city: "Dallas, TX", phone: "(214) 555-0142", email: "office@trin•••.com", rating: "4.9", reviews: 312, status: "valid" },
  { name: "Lakewood Roof & Gutter", city: "Dallas, TX", phone: "(214) 555-0187", email: "info@lake•••.com", rating: "4.7", reviews: 158, status: "valid" },
  { name: "Oak Cliff Exteriors", city: "Dallas, TX", phone: "(469) 555-0110", email: "hello@oakc•••.com", rating: "4.8", reviews: 96, status: "catch_all" },
  { name: "Bluebonnet Roofing Co.", city: "Garland, TX", phone: "(972) 555-0164", email: "bids@blue•••.com", rating: "4.6", reviews: 241, status: "valid" },
  { name: "Elm Fork Restoration", city: "Irving, TX", phone: "(972) 555-0129", email: "—", rating: "4.5", reviews: 37, status: "" },
];

// Share of businesses with a website where plek found an email. Measured December 4, 2026:
// 133 of 176, from 50-place pulls of roofers (Dallas), dentists (Phoenix), med spas (Miami)
// and plumbers (Denver). Set to null to hide the stat.
const EMAIL_FOUND_RATE: number | null = 75;

const GITHUB = "https://github.com/rjcuff/plek";

// Where the data comes from, and what each source adds to a row.
const SOURCES = [
  ["Overture Maps", "18M+ US places from open map data. Name, address, phone, website and category."],
  ["Google Maps", "Live results through DataForSEO. Adds the rating, review count and Google place ID."],
  ["The business's own website", "plek reads it for emails, extra phones and social profiles. It names itself and follows robots.txt."],
  ["MillionVerifier", "Checks each email and marks it valid, catch-all, invalid or unknown."],
];

const PAY_AS_YOU_GO = [
  ["Start with $1 free", "Your key comes by email with $1 of credit. No card needed to try it."],
  ["Top up when you need to", "Add $5 or more by card. No plan, no seats, no monthly fee."],
  ["Only pay for what comes back", "Every call reports its cost. Big pulls reserve the worst case and refund the rest. Failed provider calls are free."],
];

const OPEN_SOURCE = [
  ["Read the code", "Every line that touches your data and your balance is on GitHub."],
  ["Run it yourself", "Self-host it free with the open map data. The hosted version just saves you the setup."],
  ["Help shape it", "New sources, new countries, new agent integrations. Open an issue or send a pull request."],
];

// Structured data so search engines can show plek as an app with a price.
const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "plek",
    url: PUBLIC_URL,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    description: "Local business data for AI agents. Places, emails, phones and social profiles, paid per result.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Pay per result, no subscription" },
  },
];

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <Hero />

      <section className="mx-auto mt-4 max-w-5xl px-5">
        <dl className={`grid grid-cols-2 gap-y-6 border-y border-border py-6 ${EMAIL_FOUND_RATE === null ? "md:grid-cols-3" : "md:grid-cols-4"}`}>
          {[
            ["18.3M", "US places in open map data"],
            ["0.1 s", "to search a whole city"],
            ...(EMAIL_FOUND_RATE === null ? [] : [[`${EMAIL_FOUND_RATE}%`, "of businesses with a website get an email"]]),
            ["$0 / month", "you pay per result"],
          ].map(([value, label]) => (
            <div key={label} className="px-3 text-center">
              <dt className="font-mono text-2xl tracking-tight">{value}</dt>
              <dd className="mt-1 text-sm text-muted-foreground">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Section
        id="data"
        title="The data, and what you get."
        intro="One ask pulls from four sources and hands back one clean row per business, the same shape whichever source it came from."
      >
        <ul className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SOURCES.map(([name, body], i) => (
            <li key={name} className="rounded-2xl border border-border bg-card p-5">
              <span className="font-mono text-sm text-accent">{i + 1}</span>
              <h3 className="mt-2 font-medium">{name}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
        <ul className="grid gap-3 md:hidden">
          {SAMPLE.map((row) => (
            <li key={row.name} className="rounded-xl border border-border-strong bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-xs text-muted-foreground">{row.city}</p>
                </div>
                {row.status ? (
                  <Badge variant={row.status === "valid" ? "success" : "warning"}>{row.status.replace("_", "-")}</Badge>
                ) : null}
              </div>
              <p className="mt-3 font-mono text-[13px]">{row.phone}</p>
              <p className="font-mono text-[13px] text-muted-foreground">{row.status ? row.email : "no email"}</p>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-xl bg-card border border-border-strong md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Email check</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SAMPLE.map((row) => (
                <TableRow key={row.name}>
                  <TableCell emphasis>
                    {row.name}
                    <span className="block text-xs font-normal text-muted-foreground">{row.city}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-[13px]">{row.phone}</TableCell>
                  <TableCell className="font-mono text-[13px]">{row.email}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-[13px]">
                    {row.rating} <span className="text-muted-foreground">({row.reviews})</span>
                  </TableCell>
                  <TableCell>
                    {row.status ? (
                      <Badge variant={row.status === "valid" ? "success" : "warning"}>{row.status.replace("_", "-")}</Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">no email</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">Sample rows. Businesses made up, emails masked.</p>
      </Section>

      <Section
        id="pricing"
        title="Pay as you go. No subscription."
        intro="A prepaid balance, charged per result. The email price only applies when an email is actually found."
      >
        <ol className="mb-8 grid gap-3 md:grid-cols-3">
          {PAY_AS_YOU_GO.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-border bg-card p-5">
              <span className="font-mono text-sm text-accent">{i + 1}</span>
              <h3 className="mt-2 font-medium">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
        <div className="mb-8 overflow-x-auto rounded-xl bg-card border border-border-strong">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>What you get</TableHead>
                <TableHead>Per 1,000</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[
                ["Place from open map data", per1k(PRICE.open), "Name, address, phone, website, category"],
                ["Place from live Google Maps", per1k(PRICE.google), "Adds rating, review count and Google place ID"],
                ["Lead with an email", `+${per1k(PRICE.email)}`, "Emails, phones and socials from the business's website"],
                ["Verified email", `+${per1k(PRICE.verify)}`, "valid, catch-all, invalid or unknown"],
                ["Failed provider call", "$0", "Never charged"],
              ].map(([what, price, note]) => (
                <TableRow key={what}>
                  <TableCell emphasis>{what}</TableCell>
                  <TableCell className="font-mono">{price}</TableCell>
                  <TableCell className="text-muted-foreground">{note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <PriceCalculator />
      </Section>

      <Section
        id="open-source"
        title="Built in the open, with the community."
        intro="plek is source available on GitHub. It's early, and the best ideas will come from the people using it."
      >
        <ul className="grid gap-3 md:grid-cols-3">
          {OPEN_SOURCE.map(([title, body]) => (
            <li key={title} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-medium">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href={GITHUB} className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background hover:bg-foreground/90">
            Star on GitHub
          </a>
          <a href={`${GITHUB}/issues/new`} className="rounded-full border border-border-strong bg-card px-5 py-2.5 text-sm font-medium hover:bg-muted">
            Suggest a feature
          </a>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          License FSL-1.1-ALv2. Each release turns Apache 2.0 two years after it ships.
        </p>
      </Section>

      <Section title="Give your agent plek." intro="Paste one line into your agent. It installs plek and asks for your key.">
        <SetupBox />
        <div className="mt-6 flex justify-center">
          <GetKeyButton size="lg">Get a free key</GetKeyButton>
        </div>
      </Section>
    </>
  );
}
