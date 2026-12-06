<p align="center">
  <a href="https://useplek.com"><img src="web/public/plek-mark.svg" width="64" alt="plek"></a>
</p>

<h1 align="center">plek</h1>

<p align="center">
  <b>Local business leads for your AI agent.</b><br>
  One ask finds the places, reads their websites, checks the emails and hands back clean rows.
</p>

<p align="center">
  <a href="https://useplek.com">Website</a> ·
  <a href="https://useplek.com/quickstart/">Quickstart</a> ·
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

1. **Find places**: live Google Maps results, or 18M+ US places from Overture Maps open data.
2. **Read websites**: emails, phones and social profiles from each business's own site (it follows robots.txt).
3. **Verify emails**: valid, catch-all, invalid or unknown.
4. **Clean rows**: one de-duplicated format, as JSON or CSV.

No scrapers to run, no provider accounts, no subscription. A prepaid balance, charged per result.

## Quickstart

Paste this into Claude Code, ChatGPT, Cursor, Grok or OpenClaw:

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
plek leads "roofer" --near "Dallas, TX" --verify --csv leads.csv
plek balance
plek topup 20
```
</details>

<details>
<summary><b>MCP</b></summary>

```sh
claude mcp add --transport http plek https://useplek.com/mcp/ --header "X-Plek-Token: plek_..."
```

Tools: `search_places`, `get_leads`, `start_leads_job`, `get_job`, `balance`, `topup`.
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
| Verified email | + $1.00 |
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

<details>
<summary><b>Code layout</b></summary>

```
src/plek/
  api.py, main.py     HTTP app: REST, /mcp, agent setup files
  service.py          places, leads and pricing, shared by REST and MCP
  mcp_server.py       MCP tools
  cli.py              the plek command
  accounts.py         sign-up, Stripe top-ups and webhook
  billing.py          accounts, API keys, balance
  limits.py           rate limits and the free-tier cap
  enrich.py           contact details from business websites
  jobs.py             background jobs for big pulls
  places.py           the common Place shape and de-duplication
  sources/            DataForSEO, MillionVerifier, Overture
  agent_docs/         llms.txt, skill.md, install.sh
skills/plek/          the OpenClaw skill (MIT-0)
scripts/              open-data download, catalog and skill export, Resend setup
web/                  the website
tests/                pytest, with recorded provider responses
```
</details>

## Data and fair use

plek returns public business information from Google Maps (through DataForSEO), Overture Maps
(CDLA Permissive 2.0) and each business's own website. Use it business to business only and follow
anti-spam law (CAN-SPAM, GDPR). Questions: [ryan.cuff@icloud.com](mailto:ryan.cuff@icloud.com).

## License

[FSL-1.1-ALv2](LICENSE): use, change and self-host it freely, but don't offer it as a competing paid
service. Each release becomes Apache 2.0 two years after it ships. The skill in `skills/plek` is MIT-0.

Built by [Ryan Cuff](https://ryancuff.com).
