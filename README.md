# plek

Local business data for AI agents. One key, priced per result.

An agent asks for something like "dentists in Phoenix, AZ" and gets back clean,
de-duplicated businesses with phones, websites, emails and social profiles.
plek picks the data source, holds the provider keys on the server, and charges
a prepaid balance per result.

Hosted at [useplek.com](https://useplek.com). Point any agent at it:

```
set up plek - https://useplek.com/llms.txt
```

## What it does

- **Places:** `/v1/places` from live Google Maps (via DataForSEO) or Overture Maps open data (18M+ US places, queried locally).
- **Leads:** `/v1/leads` adds emails, phones and social profiles found on each business's website (respects robots.txt), with optional email verification.
- **Jobs:** `/v1/jobs/leads` for big pulls. The worst-case cost is reserved up front and the rest refunded.
- **Accounts:** `/v1/signup` emails a key with $1 of free credit; `/v1/topup` returns a Stripe Checkout link.
- **Agents:** an MCP server at `/mcp/`, a `plek` CLI, `/llms.txt`, `/skill.md` and an OpenClaw skill in `skills/plek`.

## Run it

```sh
python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest -q                                   # recorded data, no live calls

python scripts/download_overture.py --out data         # open data, about 1.4 GB
.venv/bin/uvicorn plek.main:app --reload
curl -X POST localhost:8000/v1/signup -H 'Content-Type: application/json' -d '{"email":"you@example.com"}'
# Without RESEND_API_KEY the key is printed in the server log.
curl -H "X-Plek-Token: plek_..." "localhost:8000/v1/places?q=dentist&near=Phoenix,%20AZ&source=open"
```

The website is a Next.js static export in `web/`, built with [easeUI](https://easeui.dev) components. The API serves it at `/`:

```sh
cd web && pnpm install && pnpm build
```

After changing a price, run `python scripts/export_catalog.py`. After changing `skill.md`, run
`python scripts/export_skill.py`. Tests fail if either copy is out of date.

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `PLEK_DATABASE_URL` | `sqlite:///plek.db` | Postgres URL in production |
| `PLEK_PUBLIC_URL` | `http://localhost:8000` | Base URL used in links and docs |
| `PLEK_OVERTURE_DIR` | `data` | Where the open data lives |
| `PLEK_WEB_DIR` | `web/out` | The built website |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | – | Google Maps source |
| `MILLIONVERIFIER_API_KEY` | – | Email verification |
| `RESEND_API_KEY` | – | Emails new API keys |
| `PLEK_EMAIL_FROM` | `plek <keys@useplek.com>` | Sender of key emails |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | – | Top-ups |
| `PLEK_FREE_CREDIT_MICRO` | `1000000` | Free credit for new accounts ($1) |

Prices are set with `PLEK_PRICE_*` variables in micro-dollars; see `src/plek/config.py`.

## Layout

```
src/plek/
  api.py, main.py     HTTP app: REST, /mcp, agent setup files
  service.py          places, leads and pricing, shared by REST and MCP
  mcp_server.py       MCP tools
  cli.py              the plek command
  accounts.py         sign-up, Stripe top-ups and webhook
  billing.py          accounts, API keys, balance
  enrich.py           contact details from business websites
  jobs.py             background jobs for big pulls
  places.py           the common Place shape and de-duplication
  sources/            DataForSEO, MillionVerifier, Overture
  agent_docs/         llms.txt, skill.md, install.sh
  catalog.py, site.py endpoint prices, /v1/catalog, the website
  models.py, db.py    tables and engine (SQLite or Postgres)
skills/plek/          the OpenClaw skill (MIT-0)
scripts/              open-data download, catalog and skill export
web/                  the website
tests/                pytest, with recorded provider responses
```

## License

[FSL-1.1-ALv2](LICENSE): use, change and self-host it freely, but don't offer it
as a competing paid service. Each release becomes Apache 2.0 two years after it ships.
The skill in `skills/plek` is MIT-0.
