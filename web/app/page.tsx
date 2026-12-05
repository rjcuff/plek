import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/motion/accordion";
import { Badge } from "@/components/motion/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/motion/table";
import { Hero } from "@/components/site/hero";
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

const PIPELINE = ["Find places", "Read websites", "Verify emails", "Clean rows"];

const STEPS = [
  ["Paste one line", "Your agent reads plek's llms.txt, installs the CLI, and asks you for your key. MCP clients add the /mcp/ address instead."],
  ["Ask for the list", "“Every med spa in Austin with an email.” plek runs the whole pipeline in one call, so your agent doesn't chain a maps tool, a scraper and a verifier."],
  ["Pay for what comes back", "Each call reports what it cost. Big pulls reserve the worst case up front and refund the rest. If a provider fails, you aren't charged."],
];

const FAQ = [
  ["Where does the data come from?", "Live Google Maps results through DataForSEO, open map data from Overture Maps (CDLA Permissive 2.0), and each business's own public website. Emails are checked with MillionVerifier. The catalog lists every source."],
  ["Is this allowed?", "plek returns public business information. The crawler names itself and follows robots.txt. Use it business to business only and follow anti-spam law: CAN-SPAM in the US, GDPR in the EU."],
  ["What if a business has no email?", "You pay the place price only. The email premium is charged only when at least one email is found."],
  ["Which agents work with it?", "Claude, ChatGPT, Cursor, Grok, OpenClaw and any other agent that can run a shell command or connect to an MCP server. Shell agents use the CLI, OpenClaw has a plek skill, MCP clients add /mcp/, and there's a plain REST API too."],
  ["How do big pulls work?", "Over 50 places, plek runs a background job. It reserves the worst-case cost, does the work, and refunds whatever wasn't used. The CLI waits for it."],
];

// Structured data so search engines can show plek as an app with a price and its FAQ.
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
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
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
        title="Rows you can use, not a pile of tabs."
        intro="Every place has the same fields, whichever source it came from. Leads add emails, phones and social links from the business's own site."
      >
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

      <Section title="One ask. plek does the rest.">
        <ol className="mx-auto mb-8 grid max-w-3xl grid-cols-2 gap-2 font-mono text-sm sm:flex sm:flex-wrap sm:items-center sm:justify-center">
          {PIPELINE.map((stage, i) => (
            <li key={stage} className="flex items-center justify-center gap-2">
              <span className="w-full rounded-full border border-border-strong bg-card px-3 py-1.5 text-center sm:w-auto">
                <span className="text-accent sm:hidden">{i + 1} </span>
                {stage}
              </span>
              {i < PIPELINE.length - 1 ? <span aria-hidden className="hidden text-muted-foreground sm:inline">→</span> : null}
            </li>
          ))}
        </ol>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-border bg-card p-6 text-center">
              <span className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-accent/10 font-mono text-sm text-accent">{i + 1}</span>
              <h3 className="mt-4 font-medium">{title}</h3>
              <p className="mt-2 text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="pricing"
        title="Pay per result. No seats."
        intro="A prepaid balance, with $1 free to start. The email premium is charged only when an email is actually found."
      >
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

      <Section title="The usual questions.">
        <Accordion className="mx-auto max-w-3xl">
          {FAQ.map(([q, a]) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger>{q}</AccordionTrigger>
              <AccordionContent>
                <p className="text-muted-foreground">{a}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Section>
    </>
  );
}
