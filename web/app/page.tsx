import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/motion/accordion";
import { Badge } from "@/components/motion/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/motion/table";
import { AgentDemo } from "@/components/site/agent-demo";
import { PriceCalculator } from "@/components/site/price-calculator";
import { Section } from "@/components/site/section";
import { SetupLine } from "@/components/site/setup-line";
import { StreetMap } from "@/components/site/street-map";
import { GetKeyButton } from "@/components/site/waitlist";
import { PRICE, per1k } from "@/lib/catalog";

// Sample output. The businesses are made up and the emails are masked.
const SAMPLE = [
  { name: "Trinity Ridge Roofing", city: "Dallas, TX", phone: "(214) 555-0142", email: "office@trin•••.com", rating: "4.9", reviews: 312, status: "valid" },
  { name: "Lakewood Roof & Gutter", city: "Dallas, TX", phone: "(214) 555-0187", email: "info@lake•••.com", rating: "4.7", reviews: 158, status: "valid" },
  { name: "Oak Cliff Exteriors", city: "Dallas, TX", phone: "(469) 555-0110", email: "hello@oakc•••.com", rating: "4.8", reviews: 96, status: "catch_all" },
  { name: "Bluebonnet Roofing Co.", city: "Garland, TX", phone: "(972) 555-0164", email: "bids@blue•••.com", rating: "4.6", reviews: 241, status: "valid" },
  { name: "Elm Fork Restoration", city: "Irving, TX", phone: "(972) 555-0129", email: "—", rating: "4.5", reviews: 37, status: "" },
];

const STEPS = [
  ["Paste one line", "Your agent reads plek's llms.txt, installs the CLI, and asks you for your key. MCP clients add the /mcp/ address instead."],
  ["Ask for the list you want", "“Every med spa in Austin with an email.” plek finds the places, reads each business's website for emails, phones and social links, and checks the emails."],
  ["Pay for what comes back", "Each call reports what it cost. Big pulls reserve the worst case up front and refund the rest. If a provider fails, you aren't charged."],
];

const FAQ = [
  ["Where does the data come from?", "Live Google Maps results through DataForSEO, open map data from Overture Maps (CDLA Permissive 2.0), and each business's own public website. Emails are checked with MillionVerifier. The catalog lists every source."],
  ["Is this allowed?", "plek returns public business information. The crawler names itself and follows robots.txt. Use it business to business only and follow anti-spam law: CAN-SPAM in the US, GDPR in the EU."],
  ["What if a business has no email?", "You pay the place price only. The email premium is charged only when at least one email is found."],
  ["Which agents work with it?", "Anything with a shell (Claude Code, Codex, Cursor, opencode) through the CLI, and any MCP client through /mcp/. There's a plain REST API too."],
  ["How do big pulls work?", "Over 50 places, plek runs a background job. It reserves the worst-case cost, does the work, and refunds whatever wasn't used. The CLI waits for it."],
];

export default function Home() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-5 pt-16 md:grid-cols-[1.05fr_1fr] md:pt-24">
        <div className="min-w-0">
          <h1 className="text-[44px] font-medium leading-[1.02] tracking-[-0.035em] text-balance md:text-[68px]">
            Local business data, for your agent.
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground md:text-xl">
            Roofers in Dallas, dentists in Phoenix, every med spa in Austin. plek finds them, pulls emails and phones from
            their websites, and checks the emails. One key, from Claude Code, Codex or any MCP client.
          </p>
          <div className="mt-8">
            <p className="mb-3 text-sm text-muted-foreground">Give this to your agent:</p>
            <SetupLine />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-muted-foreground">
            <GetKeyButton size="md">Get a key, $1 free</GetKeyButton>
            <span>No subscription. Pay per result.</span>
          </div>
        </div>

        <div className="relative">
          <div className="absolute inset-0 -mx-5 overflow-hidden md:mx-0 md:rounded-2xl md:shadow-[0_0_0_1px_var(--border)]">
            <StreetMap className="h-full w-full" />
          </div>
          <div className="relative flex justify-center px-5 py-12 md:px-10 md:py-16">
            <AgentDemo />
          </div>
          <p className="mt-3 text-right text-xs text-muted-foreground">Example run</p>
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-5">
        <dl className="grid grid-cols-2 gap-y-6 border-y border-border py-6 md:grid-cols-4">
          {[
            ["18.3M", "US places in open map data"],
            ["0.1 s", "to search a whole city"],
            ["9 of 20", "Dallas roofers had an email in our first test run"],
            ["$0 / month", "you pay per result"],
          ].map(([value, label]) => (
            <div key={label} className="pr-6">
              <dt className="font-mono text-2xl tracking-tight">{value}</dt>
              <dd className="mt-1 text-sm text-muted-foreground">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Section
        label="What comes back"
        title="Rows you can use, not a pile of tabs."
        intro="Every place has the same fields, whichever source it came from. Leads add emails, phones and social links from the business's own site."
      >
        <div className="overflow-x-auto rounded-xl bg-card shadow-[0_0_0_1px_var(--border-strong)]">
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
        <p className="mt-3 text-xs text-muted-foreground">Sample rows. Businesses made up, emails masked.</p>
      </Section>

      <Section label="How it works" title="Ask for a job, not a tool.">
        <ol className="grid gap-0">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="grid gap-2 border-t border-border py-6 first:border-t-0 first:pt-0 md:grid-cols-[48px_240px_1fr]">
              <span className="text-muted-foreground">{i + 1}</span>
              <h3 className="font-medium">{title}</h3>
              <p className="text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="pricing"
        label="Pricing"
        title="Pay per result. No seats."
        intro="A prepaid balance, with $1 free to start. The email premium is charged only when an email is actually found."
      >
        <div className="mb-8 overflow-x-auto rounded-xl bg-card shadow-[0_0_0_1px_var(--border-strong)]">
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

      <Section label="Questions" title="The usual questions.">
        <Accordion className="max-w-3xl">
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
