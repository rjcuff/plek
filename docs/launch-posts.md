# Launch posts (drafts)

Post these yourself, one a day, and reply to every comment the first few hours.
Facts to keep straight: open-data places $0.50 per 1,000, Google Maps places $2 per 1,000,
+$3 per 1,000 only when an email is found, $1 free credit, top-ups from $5, no subscription.
Email verification is not live yet: don't promise it.

---

## Show HN

**Title:** Show HN: Plek – local business leads for AI agents, pay per result

**Body:**

I kept watching agents burn tokens chaining a Maps scraper, a website crawler and an email
finder to answer "find me every roofer in Dallas with an email". Plek does that in one call.

You give it a trade and a place. It pulls places from Overture Maps open data (18M+ US places)
or live Google Maps (through DataForSEO), reads each business's own website for emails, phones
and social links, drops emails whose domain can't receive mail, adds NPI data (legal name, owner
or practice manager) for healthcare, and hands back one de-duplicated row per business.

It works as an MCP server, a CLI and a REST API. Setup is one line you paste into your agent:

    set up plek - https://useplek.com/llms.txt

Pricing is per result with a prepaid balance: $0.50 per 1,000 open-data places, $2 per 1,000
Google Maps places, plus $3 per 1,000 only for leads where an email was found. Failed provider
calls are free. New keys get $1 of credit, no card.

The code is public (FSL, becomes Apache 2.0 after two years) and you can self-host it:
https://github.com/rjcuff/plek

I'd love feedback on the result quality for your trade and city, and on what fields are missing.

---

## r/mcp  (also fits r/ClaudeAI on a weekday)

**Title:** I built an MCP server that gives agents local business leads in one tool call

**Body:**

plek is a remote MCP server (Streamable HTTP) with six tools: search_places, get_leads,
start_leads_job, get_job, balance and topup.

    claude mcp add --transport http plek https://useplek.com/mcp/ --header "X-Plek-Token: plek_..."

Ask "find 50 dentists in Phoenix with emails" and get_leads returns one row per business:
name, address, phone, website, emails found on their own site, socials, and for healthcare the
NPI record with the authorized official's name. Big pulls run as a background job you poll.

Pay per result, $1 free credit, no subscription. Source: https://github.com/rjcuff/plek
Feedback on tool descriptions very welcome. I want agents to pick the right tool first try.

---

## r/SideProject

**Title:** plek: I made "find me every med spa in Miami with an email" a one-line agent task

**Body:**

Side project from the last few weeks. Agents are good at outreach work but bad at gathering
the list: they chain three or four tools and get messy results. plek is one call that finds
local businesses (open map data or live Google Maps), reads their websites for contacts, and
returns clean rows. Pay per result, $1 free to try, code is public.

https://useplek.com

What I'd love to know: which trades and cities would you test it on, and what's missing?

---

## Where else (no post needed)

- awesome-mcp-servers PR #21931: open, waiting on review.
- awesome-remote-mcp-servers: PR ready once you star the repo (their rule).
- Glama: listed as a server and as a connector.
- Official MCP registry: listed as com.useplek/plek.
- Smithery, mcp.so, PulseMCP: need you to sign in and submit the GitHub URL.
