import type { Metadata } from "next";
import { CopyButton } from "@/components/motion/copy-button";
import { PageHead, Section } from "@/components/site/section";
import { SetupLine } from "@/components/site/setup-line";

export const metadata: Metadata = {
  title: "Use cases",
  description:
    "Prompts that get local business lists from your AI agent: cold-email leads, local SEO audits, market sizing, site scouting and more, with the cost of each.",
  alternates: { canonical: "/use-cases/" },
};

// Who buys local business data, and a prompt that gets them what they need.
// "per1k" is the worst case per 1,000 places for the calls the prompt uses.
const CASES = [
  { who: "Lead-gen and cold-email agencies", prompt: "Find every roofer in Dallas, TX with a verified email. Write a one-line opener for each from their rating and website, and save it to roofers.csv.", uses: "leads, Google Maps, verify", per1k: "$6" },
  { who: "Software for local businesses", prompt: "Find salons in Chicago whose website has no online booking link. List name, phone, email and website.", uses: "leads, open data", per1k: "$3.50" },
  { who: "Web designers", prompt: "List hair salons in Tampa, FL that have no website at all. Sort by review count.", uses: "places, Google Maps", per1k: "$2" },
  { who: "Local SEO agencies", prompt: "Map every coffee shop in Austin with rating and review count. Which five are weakest within 2 miles of downtown?", uses: "places, Google Maps", per1k: "$2" },
  { who: "Franchise and site selection", prompt: "Count gyms in each Phoenix-area city and show where there are the fewest.", uses: "places, open data", per1k: "$0.50" },
  { who: "Directory sites", prompt: "Build a list of every chiropractor in Ohio with phone, website and address for my directory.", uses: "places, open data", per1k: "$0.50" },
  { who: "Recruiters", prompt: "Find dental clinics in Denver with an email address. I'm placing dental hygienists.", uses: "leads, open data", per1k: "$3.50" },
  { who: "AI receptionists and voice agents", prompt: "Find med spas in Miami with a phone number and a website. Note which list after-hours numbers.", uses: "leads, open data", per1k: "$3.50" },
  { who: "Market research", prompt: "How many plumbers are there in Tampa vs Orlando? Show the share with a website and with an email.", uses: "leads, open data", per1k: "$3.50" },
];

export default function UseCasesPage() {
  return (
    <>
      <PageHead
        label="Use cases"
        title="Who uses it, and what they ask."
        intro="Paste any of these into your agent once plek is set up. Prices are the worst case per 1,000 places."
      />
      <Section label="Prompts" title="Nine jobs plek does today.">
        <ul>
          {CASES.map((c) => (
            <li key={c.who} className="grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-border py-6 md:grid-cols-[220px_minmax(0,1fr)_auto] md:gap-8">
              <div>
                <h3 className="font-medium">{c.who}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {c.uses} · up to {c.per1k} / 1K
                </p>
              </div>
              <p className="font-mono text-[13.5px] leading-relaxed">{c.prompt}</p>
              <CopyButton value={c.prompt} label="Copy" className="self-start" />
            </li>
          ))}
        </ul>
      </Section>
      <Section label="Start" title="Set up with one line.">
        <SetupLine />
      </Section>
    </>
  );
}
