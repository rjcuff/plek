# plek

One key for local business data, built for AI agents. ("plek" is Dutch for "place".)

An agent sends one request, like "dentists in Phoenix, AZ", and gets back clean,
de-duplicated businesses. plek picks the data provider, adds the provider's key
on the server, and charges a prepaid balance per result.

Plan: `~/reports/Local data gateway plan.md`.

## Status

Works end to end on real open data today. The Google Maps source and email verification are waiting on accounts.

- **REST API**
  - `/v1/places` and `/v1/leads` with `source=google` (DataForSEO, $0.002/place) or `source=open` (Overture, $0.0005/place)
  - `/v1/balance`
  - `/v1/jobs/leads` and `/v1/jobs/{id}` for big pulls (reserves the worst case, refunds the rest)
- **Open data:** 18.3M US places on local disk, about 0.1s per search.
- **Leads:** crawl each business's website for emails, phones and socials (respects robots.txt), and merge in emails Overture already has.
- **MCP server** at `/mcp/`: `search_places`, `get_leads`, `start_leads_job`, `get_job`, `balance`.
- **Agent setup:** `/llms.txt`, `/skill.md`, `/install.sh`, plus a landing page at `/`.
- **CLI:** `plek login | balance | search | leads`, with `--source`, `--json` and `--csv`. Big pulls run as jobs automatically.
- **Deploy:** Dockerfile (the open data goes on a volume at `/data`).

Real run (2026-12-04): `plek leads "roofer" --near "Dallas, TX" --source open --limit 20` returned 20 roofers in 5.4s for $0.037. 9 had an email (45%, against 19% from open data alone) and 10 had social links.

Open data setup: `python scripts/download_overture.py --out data` (about 1.4 GB, about 10 minutes).

- **Sign-up and billing:** `POST /v1/signup` emails a key with $1 credit (Resend); `POST /v1/topup` returns a Stripe Checkout link; the Stripe webhook adds the credit once per payment. CLI: `plek signup`, `plek topup`. MCP: `topup`.
- **OpenClaw:** `/skill.md` has OpenClaw metadata; `skills/plek/SKILL.md` is the ClawHub copy (`python scripts/export_skill.py`); `install.sh` adds the skill when `~/.openclaw` exists.
- **Deploy:** `fly.toml` for Fly.io.

Going live needs accounts (domain, Fly, Neon, Stripe, Resend, DataForSEO, MillionVerifier, PyPI, ClawHub): see [docs/launch.md](docs/launch.md).

## Run it

```sh
python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest -q                       # all tests use recorded data, no live calls

export DATAFORSEO_LOGIN=... DATAFORSEO_PASSWORD=...   # from app.dataforseo.com/api-access
.venv/bin/python -m plek.admin create-account you@example.com --credit 5   # prints an API key (or POST /v1/signup)
.venv/bin/uvicorn plek.main:app --reload

curl -H "X-Plek-Token: plek_..." "localhost:8000/v1/places?q=dentist&near=Phoenix,%20AZ&limit=20"
```

### The website

Next.js (static export) with [easeUI](https://easeui.dev) components, in `web/`. Build it and the API serves it at `/`:

```sh
cd web && pnpm install && pnpm build      # writes web/out, served by uvicorn above
pnpm dev                                  # live editing at localhost:3000 (the waitlist form needs the API)
```

Prices on the site come from `web/lib/catalog.json`. After changing a price, run
`python scripts/export_catalog.py`; a test fails if the file is out of date.

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PLEK_DATABASE_URL` | `sqlite:///plek.db` | Use Postgres (Neon) in production |
| `PLEK_PUBLIC_URL` | `http://localhost:8000` | Used in `topup_url` |
| `PLEK_PRICE_PER_PLACE_MICRO` | `2000` | $0.002 per place |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | – | Provider credentials (server only) |
| `MILLIONVERIFIER_API_KEY` | – | Email verification (server only) |
| `PLEK_WEB_DIR` | `web/out` | The built website, served at `/` |
| `RESEND_API_KEY` | – | Emails new API keys. Without it the key is written to the server log |
| `PLEK_EMAIL_FROM` | `plek <keys@plek.to>` | Sender of key emails |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | – | Top-ups. Without them `/v1/topup` answers 503 |
| `PLEK_FREE_CREDIT_MICRO` | `1000000` | Free credit for new accounts ($1) |
| `PLEK_PRICE_PER_EMAIL_LEAD_MICRO` / `PLEK_PRICE_PER_VERIFY_MICRO` | `3000` / `1000` | Lead pricing |

## Layout

```
src/plek/
  api.py              HTTP app: REST routes, /mcp mount, agent setup files
  service.py          what plek does (places, leads, pricing), shared by REST and MCP
  mcp_server.py       MCP tools, thin wrappers over service.py
  cli.py              the `plek` command
  enrich.py           finds emails, phones and socials on business websites (respects robots.txt)
  accounts.py         sign-up by email (Resend), Stripe top-ups and webhook
  billing.py          accounts, API keys, balance (charge/add_credit)
  places.py           the common Place shape and de-duplication
  sources/dataforseo.py       Google Maps via DataForSEO
  sources/millionverifier.py  email verification
  jobs.py             background jobs for big lead pulls
  sources/overture.py free open places data (DuckDB over local Parquet)
  agent_docs/         llms.txt, skill.md, install.sh
  site.py             serves the built website, plus /v1/catalog and /waitlist
  catalog.py          every endpoint with its price, for the site and /v1/catalog
  models.py, db.py    tables and engine (SQLite locally, Postgres in prod)
  admin.py            create accounts and add credit until Stripe exists
scripts/download_overture.py   one-time US open-data download
scripts/export_catalog.py      writes web/lib/catalog.json for the website
web/                  the website: Next.js, easeUI components in components/motion
tests/                pytest, with recorded provider responses in fixtures/
```
