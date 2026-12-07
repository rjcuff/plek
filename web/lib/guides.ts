import { PRICE, SETUP_LINE } from "./catalog";

// Short how-to guides for people searching for these jobs. Every price and field here is real:
// prices come from the catalog, fields from what /v1/leads returns.

export type Step = { heading: string; body: string; prompt?: string; code?: string };
export type Guide = { slug: string; title: string; description: string; intro: string; steps: Step[] };

// Cents for totals, four decimals for a single result ("$0.0035").
const usd = (micro: number) => `$${(micro / 1_000_000).toFixed(micro < 10_000 ? 4 : 2)}`;
const lead = PRICE.google + PRICE.email; // worst case for one Google lead with an email
const openLead = PRICE.open + PRICE.email;

const SETUP: Step = {
  heading: "Set up plek",
  body: "Paste this one line into Claude Code, Codex, Cursor or any agent with a shell. It installs the plek CLI and asks for your key, which comes by email with $1 of free credit. No card needed.",
  code: SETUP_LINE,
};

export const guides: Guide[] = [
  {
    slug: "lead-list-with-claude-code",
    title: "How to build a local lead list with Claude Code",
    description: "Ask Claude Code for every roofer, dentist or salon in a city with an email, and get a clean CSV back in one step. Costs and fields included.",
    intro: "Claude Code can do the whole job: find the businesses, read their websites for emails, and save a spreadsheet. plek is the tool it uses to do it in one call.",
    steps: [
      SETUP,
      {
        heading: "Ask for the list",
        body: "Say what you want in plain words. Claude runs plek, which finds the places on Google Maps, visits each website for emails, phones and social links, drops emails whose domain can't take mail, and writes one row per business.",
        prompt: "Find 50 roofers in Dallas, TX with an email and save them to roofers.csv.",
      },
      {
        heading: "What you get",
        body: "Each row has the name, address, phone, website, rating and review count, the emails found on the business's own site, social profiles, what the site runs on (WordPress, Wix, a booking tool, ad pixels) and how healthy the site is. Healthcare leads add the NPI owner or manager, and Texas trades add the state license holder.",
      },
      {
        heading: "What it costs",
        body: `Places from Google Maps cost ${usd(PRICE.google)} each, plus ${usd(PRICE.email)} only for rows where an email was found. So 50 leads cost at most ${usd(50 * lead)}, and the free credit covers it. Every call prints its cost.`,
      },
      {
        heading: "Then put it to work",
        body: "Keep going in the same chat. Claude already has the rows, so it can write the outreach too.",
        prompt: "For each roofer in roofers.csv, write a one-line opener from their rating and website. Skip any without an email.",
      },
    ],
  },
  {
    slug: "find-businesses-with-outdated-websites",
    title: "Find local businesses with outdated websites",
    description: "For web designers and agencies: find businesses with no mobile site, an old copyright year or no website at all, with emails to pitch them.",
    intro: "The easiest web design client is a business whose site is clearly behind. plek checks every website it visits, so your agent can sort the whole city by who needs help most.",
    steps: [
      SETUP,
      {
        heading: "Ask for the leads with site health",
        body: "Every lead comes with a site object: https, mobile_ready, copyright_year (the latest year in the footer), contact_form and click_to_call. Ask your agent to filter on them.",
        prompt: "Find 100 plumbers in Phoenix, AZ with plek leads. Keep the ones whose site isn't mobile ready or whose copyright year is before 2022, and save them to redesign.csv with the reason for each.",
      },
      {
        heading: "Businesses with no website",
        body: "These are often the best leads of all. A plain places search returns them too: they're the rows with no website.",
        prompt: "List hair salons in Tampa, FL that have no website at all, sorted by review count.",
      },
      {
        heading: "What it costs",
        body: `With open map data, a lead costs at most ${usd(openLead)}, so 100 leads are at most ${usd(100 * openLead)}. With live Google Maps it's at most ${usd(lead)} a lead. The website checks are free.`,
      },
    ],
  },
  {
    slug: "google-maps-scraper-for-ai-agents",
    title: "A Google Maps scraper for AI agents, without running a scraper",
    description: "Give your AI agent Google Maps business data, website emails and socials in one MCP or CLI call, paid per result. No Apify actors, proxies or chaining.",
    intro: "The usual way to get local business leads into an agent is to chain a Maps scraper, a website crawler and an email finder, then clean up the mess. plek does all three in one call and returns one clean row per business.",
    steps: [
      {
        heading: "Connect it over MCP",
        body: "Add plek as a remote MCP server with your key in a header. Tools: search_places, get_leads, start_leads_job, get_job, new_businesses, federal_contracts, balance, topup and rotate_key.",
        code: 'claude mcp add --transport http plek https://useplek.com/mcp/ --header "X-Plek-Token: plek_..."',
      },
      { ...SETUP, heading: "Or use the CLI" },
      {
        heading: "One call instead of three",
        body: "get_leads finds the places (live Google Maps through DataForSEO, or 18M+ US places from Overture open data), visits each business's own website for emails, phones and social links, and removes duplicates. Big pulls run as a background job the agent polls.",
      },
      {
        heading: "Paid per result",
        body: `${usd(PRICE.google * 1000)} per 1,000 Google Maps places or ${usd(PRICE.open * 1000)} per 1,000 open-data places, plus ${usd(PRICE.email * 1000)} per 1,000 only where an email is found. Failed calls are free, there's no subscription, and credit never expires.`,
      },
    ],
  },
  {
    slug: "texas-contractor-license-lookup",
    title: "Texas electricians, HVAC companies and salons with their license holders",
    description: "Pull Texas electrical contractors, HVAC companies and salons with the state license number, holder name and expiry date, plus emails from their websites.",
    intro: "Texas publishes every trade license as open data. plek matches it to each lead, so your agent knows who holds the license and whether it's still active.",
    steps: [
      SETUP,
      {
        heading: "Ask for licensed leads",
        body: "For Texas electricians, HVAC companies, salons and appliance installers, each lead gets a license object: the state license number, type, the holder's name, the expiry date and whether it's active today.",
        prompt: "Find 100 electricians in Dallas, TX with plek leads. Save name, phone, email, license holder and license expiry to electricians.csv.",
      },
      {
        heading: "Turn it into a pitch",
        body: "The license holder is often the owner, which gives you a name to ask for. An expired license is a reason to call on its own.",
        prompt: "From electricians.csv, list the ones whose license expires in the next 90 days and draft a short note to each holder.",
      },
      {
        heading: "What it costs",
        body: `The license match is free. Leads cost at most ${usd(lead)} each from Google Maps or ${usd(openLead)} from open data.`,
      },
    ],
  },
];

export function findGuide(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}
