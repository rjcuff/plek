<p align="center">
  <a href="https://useplek.com"><img src="web/public/plek-mark.svg" width="64" alt="plek"></a>
</p>

<h1 align="center">plek</h1>

<p align="center">
  <b>Local business leads for your AI agent.</b><br>
  One ask finds the places, reads their websites for contacts and hands back clean rows.
</p>

<p align="center">
  <a href="https://useplek.com">Website</a> ·
  <a href="https://useplek.com/quickstart/">Quickstart</a> ·
  <a href="https://useplek.com/connectors/">Connectors</a> ·
  <a href="https://useplek.com/catalog/">Catalog</a> ·
  <a href="https://useplek.com/llms.txt">llms.txt</a> ·
  <a href="https://useplek.com/docs">API reference</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: FSL-1.1-ALv2" src="https://img.shields.io/badge/license-FSL--1.1--ALv2-black"></a>
  <img alt="MCP server" src="https://img.shields.io/badge/MCP-server-e8551f">
  <img alt="Pay per result" src="https://img.shields.io/badge/billing-pay%20per%20result-black">
</p>

![plek: local business leads for your AI agent](docs/assets/plek-hero.png)

## What it does

Ask your agent for "every med spa in Miami with an email" and plek does the whole job in one call:

1. **Find places**: live Google Maps results (ratings, review counts), or 18M+ US places from Overture Maps open data.
2. **Read websites**: emails, phones, social profiles and website tech from each business's own site. It follows robots.txt ([plekbot](https://useplek.com/bot/)).
3. **Drop dead emails**: a free DNS check removes emails whose domain can't receive mail.
4. **Add owner names for healthcare**: the NPI Registry's authorized official (often the owner or practice manager), free.
5. **Add state licenses for Texas trades**: HVAC, electrical, salon and appliance licenses with the holder and expiry, and liquor licenses (TABC) with the owner and issue date for bars and restaurants, from Texas open data, free.
6. **Score each website**: https, mobile-ready, last-updated year, contact form, click-to-call, hiring and domain age, free.
7. **Find new businesses**: openings in every Texas city (state sales tax permits, often before the doors open), Los Angeles, San Francisco, Chicago and Seattle, with owners where published.
8. **Find federal contract winners**: local businesses that won US government contracts, with totals and agencies, from USAspending.gov. Good for selling (they're growing) and sourcing (proven suppliers).
9. **Add health inspections**: the latest restaurant inspection in Chicago, the Seattle area and New York City, with result and violations, free.
10. **Name the email host**: Google Workspace, Microsoft 365, GoDaddy or none, from DNS, free.
11. **Clean rows**: one de-duplicated format, as JSON or CSV.

Email verification (valid, catch-all, invalid) is coming soon. Until then `verify=true` returns `unknown` and costs nothing.

No scrapers to run, no provider accounts, no subscription. A prepaid balance, charged per result.

## Quickstart

Paste this into any agent with a shell or MCP: Claude Code, Codex, Cursor, OpenClaw and others.

```
set up plek - https://useplek.com/llms.txt
```

Your agent reads the setup file, installs the CLI and asks for your key. New keys come by email with $1 of free credit.

<details>
<summary><b>CLI</b></summary>

```sh
curl -fsSL https://useplek.com/install.sh | sh
plek signup you@company.com          # the key arrives by email
plek login
plek search "dentist" --near "Phoenix, AZ"
plek leads "roofer" --near "Dallas, TX" --csv leads.csv
plek new "restaurant" --in "San Francisco"   # businesses that just opened
plek balance
plek topup 20
plek rotate                          # key leaked? all keys die, a new one is emailed
```
</details>

<details>
<summary><b>MCP</b></summary>

```sh
claude mcp add --transport http plek https://useplek.com/mcp/ --header "X-Plek-Token: plek_..."
```

Tools: `search_places`, `get_leads`, `start_leads_job`, `get_job`, `new_businesses`, `federal_contracts`, `balance`, `topup`, `rotate_key`.
Also in the [official MCP registry](https://registry.modelcontextprotocol.io) as `com.useplek/plek` and on [Glama](https://glama.ai/mcp/connectors/com.useplek/plek).
</details>

<details>
<summary><b>REST</b></summary>

```sh
curl -H "X-Plek-Token: plek_..." \
  "https://useplek.com/v1/leads?q=med%20spa&near=Miami,%20FL&limit=20"
```

Every paid response carries `X-Plek-Cost-Micro` (1 USD = 1,000,000 micro).
</details>

<details>
<summary><b>OpenClaw</b></summary>

```sh
mkdir -p ~/.openclaw/skills/plek
curl -fsSL https://useplek.com/skill.md -o ~/.openclaw/skills/plek/SKILL.md
```
</details>

## Pricing

| | Per 1,000 |
|---|---|
| Place from open map data | $0.50 |
| Place from live Google Maps | $2.00 |
| Lead with an email found | + $3.00 |
| New business (Texas, LA, SF, Chicago, Seattle) | $0.50 |
| Federal contract winner | $0.50 |
| Verified email (coming soon) | + $1.00, $0 until live |
| Failed provider call | $0 |

The email price is charged only when an email is found. Big pulls reserve the worst case up front and refund the rest.
Free credit covers up to 100 results per call; there are 60 requests a minute per account.

## Try it on Glama

<a href="https://glama.ai/mcp/servers/rjcuff/plek"><img src="https://glama.ai/mcp/servers/rjcuff/plek/badges/score.svg" alt="plek MCP server on Glama"></a>

plek is listed on [Glama](https://glama.ai/mcp/servers/rjcuff/plek). There you can browse its tools, check its quality score and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector) before you install anything.

## Self-hosting

```sh
python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest -q                                   # recorded data, no live calls
python scripts/download_overture.py --out data         # open data, about 1.4 GB
.venv/bin/uvicorn plek.main:app --reload
```

The website is a Next.js static export in `web/` (`pnpm build`), served by the API at `/`.
After changing a price run `python scripts/export_catalog.py`; after changing `skill.md` run
`python scripts/export_skill.py`. Tests fail if either copy is out of date.

Defaults are for running locally; the hosted service sets them in `fly.toml` and Fly secrets.

| Variable | Local default | Meaning |
|---|---|---|
| `PLEK_DATABASE_URL` | `sqlite:///plek.db` | SQLite or Postgres |
| `PLEK_PUBLIC_URL` | `http://localhost:8000` | Base URL used in links and docs |
| `PLEK_OVERTURE_DIR` | `data` | Where the open data lives |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | – | Google Maps source (without it, open data is the default) |
| `MILLIONVERIFIER_API_KEY` | – | Email verification |
| `RESEND_API_KEY` | – | Emails new API keys |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | – | Top-ups |
| `PLEK_FREE_CREDIT_MICRO` | `1000000` | Free credit for new accounts ($1) |
| `PLEK_PRICE_PER_PLACE_MICRO` | `2000` | Google Maps place |
| `PLEK_PRICE_PER_OPEN_PLACE_MICRO` | `500` | Open-data place |
| `PLEK_PRICE_PER_EMAIL_LEAD_MICRO` | `3000` | Lead with an email found |
| `PLEK_PRICE_PER_VERIFY_MICRO` | `1000` | Verified email |
| `PLEK_EMAIL_FROM` | `plek <keys@useplek.com>` | Sender for key emails |
| `PLEK_WEB_DIR` | `web/out` | The built website |
| `PLEK_ALERT_EMAIL` | – | Gets a note on each new account and payment |

<details>
<summary><b>Code layout</b></summary>

```
src/plek/
  api.py, main.py     HTTP app: REST, /mcp, agent setup files
  site.py             serves the website and /v1/catalog
  catalog.py          endpoints, prices and sources, one list for site and docs
  models.py, db.py    tables and database setup
  admin.py            create accounts and add credit by hand
  service.py          places, leads and pricing, shared by REST and MCP
  mcp_server.py       MCP tools
  cli.py              the plek command
  accounts.py         sign-up, Stripe top-ups and webhook
  billing.py          accounts, API keys, balance
  limits.py           rate limits and the free-tier cap
  enrich.py           contact details from business websites
  mailcheck.py        free DNS check that a domain takes mail
  jobs.py             background jobs for big pulls
  places.py           the common Place shape and de-duplication
  sources/            DataForSEO, Overture, NPI Registry, Texas licenses, new businesses, MillionVerifier
  rdap.py             domain registration dates
  agent_docs/         llms.txt, skill.md, install.sh
skills/plek/          the OpenClaw skill (MIT-0)
scripts/              open-data download, catalog and skill export, Resend setup
web/                  the website
tests/                pytest, with recorded provider responses
```
</details>

## Data and fair use

plek returns public business information from Google Maps (through DataForSEO), Overture Maps
(CDLA Permissive 2.0), the NPI Registry, Texas TDLR, the Texas Comptroller and city open data (Seattle, Los Angeles, San Francisco,
Chicago), RDAP registry records and each business's own website. Use it business to business only and follow
anti-spam law (CAN-SPAM, GDPR). Questions: [ryan.cuff@icloud.com](mailto:ryan.cuff@icloud.com).

## License

[FSL-1.1-ALv2](LICENSE): use, change and self-host it freely, but don't offer it as a competing paid
service. Each release becomes Apache 2.0 two years after it ships. The skill in `skills/plek` is MIT-0.

Built by [Ryan Cuff](https://ryancuff.com).
