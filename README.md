# plek

One key for local business data, built for AI agents. ("plek" is Dutch for "place".)

An agent sends one request, like "dentists in Phoenix, AZ", and gets back clean,
de-duplicated businesses. plek picks the data provider, adds the provider's key
on the server, and charges a prepaid balance per result.

Plan: `~/reports/Local data gateway plan.md`.

## Status

Built so far (all tests use recorded data; no live provider calls):

- **REST API**
  - `GET /v1/places?q=dentist&near=Phoenix, AZ&limit=100`: Google Maps results via DataForSEO, de-duplicated. $0.002 per place.
  - `GET /v1/leads?...&verify=true`: places plus emails, phones and socials crawled from each website. +$0.003 per place with an email, +$0.001 per verified email (MillionVerifier).
  - `GET /v1/balance`
- **MCP server** at `/mcp/` (`search_places`, `get_leads`, `balance`), authenticated by the `X-Plek-Token` header.
- **Agent setup**: `/llms.txt`, `/skill.md`, `/install.sh`. The pitch is "set up plek - https://plek.to/llms.txt".
- **CLI**: `plek login | balance | search | leads` with `--json` and `--csv`. Each paid call prints a cost line to stderr.
- **Money rules**:
  - Prepaid balance in micro-dollars.
  - Before spending anything upstream, plek checks the balance covers the worst-case cost of the call. If not, it returns `402` with a `topup_url`.
  - A provider failure returns `502` and the customer isn't charged.
  - Every call is logged with what we charged and what the provider cost us.

Waiting on accounts: DataForSEO and MillionVerifier keys, Stripe, hosting, the plek.to domain, and a PyPI release (`plek` is free on PyPI).

Next: the free Foursquare and Overture layer, Stripe top-ups, sign-up and browser login, async jobs for big lead pulls, deploy.

## Run it

```sh
python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest -q                       # all tests use recorded data, no live calls

export DATAFORSEO_LOGIN=... DATAFORSEO_PASSWORD=...   # from app.dataforseo.com/api-access
.venv/bin/python -m plek.admin create-account you@example.com --credit 5   # prints an API key
.venv/bin/uvicorn plek.main:app --reload

curl -H "X-Plek-Token: plek_..." "localhost:8000/v1/places?q=dentist&near=Phoenix,%20AZ&limit=20"
```

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PLEK_DATABASE_URL` | `sqlite:///plek.db` | Use Postgres (Neon) in production |
| `PLEK_PUBLIC_URL` | `http://localhost:8000` | Used in `topup_url` |
| `PLEK_PRICE_PER_PLACE_MICRO` | `2000` | $0.002 per place |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | – | Provider credentials (server only) |
| `MILLIONVERIFIER_API_KEY` | – | Email verification (server only) |
| `PLEK_PRICE_PER_EMAIL_LEAD_MICRO` / `PLEK_PRICE_PER_VERIFY_MICRO` | `3000` / `1000` | Lead pricing |

## Layout

```
src/plek/
  api.py              HTTP app: REST routes, /mcp mount, agent setup files
  service.py          what plek does (places, leads, pricing), shared by REST and MCP
  mcp_server.py       MCP tools, thin wrappers over service.py
  cli.py              the `plek` command
  enrich.py           finds emails, phones and socials on business websites (respects robots.txt)
  billing.py          accounts, API keys, balance (charge/add_credit)
  places.py           the common Place shape and de-duplication
  sources/dataforseo.py       Google Maps via DataForSEO
  sources/millionverifier.py  email verification
  agent_docs/         llms.txt, skill.md, install.sh
  models.py, db.py    tables and engine (SQLite locally, Postgres in prod)
  admin.py            create accounts and add credit until Stripe exists
tests/                pytest, with recorded provider responses in fixtures/
```
