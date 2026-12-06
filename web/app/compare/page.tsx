import type { Metadata } from "next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/motion/table";
import { PageHead, Section } from "@/components/site/section";
import { PRICE, per1k } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "plek vs Outscraper, Apify and Clay for local leads",
  description:
    "How plek compares with Outscraper, Apify, Clay and building your own scraper: price per 1,000 places, emails, agent support and billing.",
  alternates: { canonical: "/compare/" },
};

// Competitor prices checked December 2026. Link to each pricing page so readers can check today's numbers.
const ROWS = [
  { name: "plek", us: true, places: `${per1k(PRICE.open)} open data, ${per1k(PRICE.google)} Google Maps`, emails: `${per1k(PRICE.open + PRICE.email)} to ${per1k(PRICE.google + PRICE.email)} all-in; the email part only when one is found`, agents: "CLI, MCP and llms.txt", billing: "Prepaid, no subscription" },
  { name: "Outscraper", url: "https://outscraper.com/google-maps-scraper/pricing", places: "$3 (first 500 free, $1 over 100K)", emails: "About $9 to $11 all-in (third-party estimate)", agents: "API and web app", billing: "Pay as you go" },
  { name: "Apify Maps scrapers", url: "https://apify.com/store", places: "About $1.50 to $7, by actor and plan", emails: "Separate actor or add-on", agents: "Partly, actors over MCP", billing: "Platform plan plus usage" },
  { name: "Clay", places: "Maps source plus enrichment, billed in credits", emails: "Waterfall enrichment, in credits", agents: "Spreadsheet app", billing: "Monthly plan" },
  { name: "Build it yourself", places: "Google Places API, about $32 for Text Search Pro, and its terms limit storing data", emails: "A scraper, an email finder and a verifier", agents: "You build it", billing: "Several accounts" },
];

export default function ComparePage() {
  return (
    <>
      <PageHead
        title="plek next to the usual options."
        intro="Prices per 1,000 results, checked December 2026. Follow the links for today's numbers."
      />
      <Section title="What a lead list costs.">
        <div className="overflow-x-auto rounded-xl bg-card border border-border-strong">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead />
                <TableHead>Places, per 1K</TableHead>
                <TableHead>With emails, per 1K</TableHead>
                <TableHead>For agents</TableHead>
                <TableHead>Billing</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map((row) => (
                <TableRow key={row.name} selected={row.us}>
                  <TableCell emphasis className="align-top whitespace-nowrap">
                    {row.name}
                    {row.url ? (
                      <a className="link block text-xs font-normal text-muted-foreground" href={row.url} rel="noopener">
                        pricing
                      </a>
                    ) : null}
                  </TableCell>
                  <TableCell className="align-top">{row.places}</TableCell>
                  <TableCell className="align-top">{row.emails}</TableCell>
                  <TableCell className="align-top">{row.agents}</TableCell>
                  <TableCell className="align-top">{row.billing}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>
      <Section title="Three reasons.">
        <ol>
          {[
            ["One key, not four", "Maps data, website reading, email finding and checks in one call, on one balance."],
            ["Your agent drives it", "Made for Claude Code, Codex and MCP: one setup line, a skill file, and a cost on every response."],
            ["Cheap where it can be", `Open map data at ${per1k(PRICE.open)} per 1,000 for the first pass, live Google Maps when you need ratings.`],
          ].map(([title, body], i) => (
            <li key={title} className="grid gap-2 border-t border-border py-6 first:border-t-0 first:pt-0 md:grid-cols-[48px_240px_1fr]">
              <span className="text-muted-foreground">{i + 1}</span>
              <h3 className="font-medium">{title}</h3>
              <p className="text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
