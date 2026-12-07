---
name: plek
description: Find local businesses (Google Maps and open map data) and their emails, phones and social links, paid per result. Use for local lead lists, competitor maps, and "find every <kind of business> in <place>" tasks.
version: 0.1.0
metadata:
  openclaw:
    emoji: "📍"
    homepage: https://useplek.com
    primaryEnv: PLEK_TOKEN
    requires:
      bins:
        - plek
    envVars:
      - name: PLEK_TOKEN
        required: false
        description: Your plek API key (plek_...). Not needed after `plek login`.
    install:
      - kind: uv
        package: git+https://github.com/rjcuff/plek
        bins: [plek]
---

# plek: local business data

## Core loop

1. Search: `plek search "dentist" --near "Phoenix, AZ" --limit 20`
   Gives name, phone, website, rating and review count. $0.002 per place.
2. Leads: `plek leads "dentist" --near "Phoenix, AZ" --limit 100 --csv leads.csv`
   Adds emails, phones and social links found on each business's website, and `tech`: what the
   site runs on (wordpress, wix, calendly, google_ads, meta_pixel...), and `site`: its health
   (https, mobile_ready, copyright_year, contact_form, click_to_call, hiring, domain_registered, email_host:
   google_workspace, microsoft_365, godaddy, none...). An old copyright year, GoDaddy email, no
   mobile view or no booking tool is a pitch. Emails on domains that can't
   receive mail are dropped before you're charged. Healthcare leads (dentists, chiropractors, med
   spas...) also get `npi`: the practice's NPI number, legal name, specialty and its authorized
   official, usually the owner, with title and phone. Texas HVAC companies, electricians, salons
   and appliance installers get `license`: the state license number, holder, expiry and `active`.
   An expired license or a named holder is a good opener. Texas bars, restaurants and stores
   that sell alcohol get `liquor_license` from TABC: type, owner, issued and expiry dates. A
   license issued in the last few weeks means a place that just opened. Restaurants and other
   food places in Chicago, the Seattle area (King County) and New York City get `inspection`:
   the latest health inspection's date, result, grade or score and first violations. A failed
   inspection is a reason to call. Free.
   $0.002 per place, +$0.003 per place where an email is found.
   Pulls over 50 places run as a background job: the CLI starts it, waits and
   prints dots. The worst-case cost is reserved first and the unused part refunded.
   Over MCP: `start_leads_job`, then `get_job` every 10-20 seconds.
3. New businesses: `plek new "restaurant" --in "San Francisco" --days 30`
   Businesses that just opened, newest first, from public open data: any Texas city ("Plano, TX",
   from state sales tax permits, often before the doors open, with an `opens` date), Los Angeles,
   San Francisco, Chicago and Seattle (with a phone). Rows: name, owner (when published), address,
   category and start date.
   $0.0005 each. New businesses need everything, so they're the best leads to pitch; follow up
   with `plek leads` for phones and emails. Over MCP: `new_businesses`.
4. Federal contracts: `plek contracts "roofing" --in "Dallas, TX"`
   Local businesses that won US government contracts in the last 180 days (`--days`), from
   USAspending.gov, any US city or a whole state. One row per business: address, total won,
   number of awards, latest award and description, agencies, industry and a link. For selling,
   they're growing and spending; for sourcing, they're proven suppliers. $0.0005 each.
   Over MCP: `federal_contracts`.
5. Verified leads (coming soon): `--verify` will check the best email of each lead for +$0.001.
   Email verification isn't live yet: `--verify` returns `unknown` and costs nothing.
5. Balance: `plek balance` (free). Add credit: `plek topup 20` prints a Stripe link for the human.
6. Leaked key: `plek rotate` revokes every key on the account and emails a new one. Then `plek login`.

Add `--json` to any command for machine-readable output.

## Two sources

- `--source google` (default): live Google Maps results, with ratings and review
  counts. $0.002 per place.
- `--source open`: open map data (Overture Maps), from a recent Overture release. No ratings,
  but good phone and website coverage, and many places already have an email.
  $0.0005 per place (4x cheaper). A good first pass for big lists, or when the
  human doesn't need ratings.

## Cost reporting

Every paid command prints a line like `cost $0.0040 · balance $0.9960` to stderr.
Tell the human what each call cost. Worst case for a call is
limit × $0.005 (google leads), or limit × $0.0035 with --source open (add $0.001 each once --verify is live). Do the maths before big pulls.

## Rules

- Ask the human before any single call that could cost more than $5, or before going
  past a budget they gave you. A loop of small calls counts as one big call.
- Start small (`--limit 20`) to check the results look right, then scale up.
- Never ask for, print or store provider keys. plek adds them on the server.
- If plek says the balance is too low, run `plek topup 20` (or the amount the human
  wants) and give them the payment link. Then stop until they say they paid.
- If the data provider failed, the human wasn't charged. Retry once later, then report.
- Free credit covers up to 100 results per call. On `free_tier_limit`, ask the human to
  add credit (`plek topup 10`) or pull 100 at a time.
- plek allows 60 requests a minute per account. On `rate_limited`, wait a minute and retry.
- Emails are found on public business websites, and ones whose domain takes no mail
  are dropped. Treat them as unverified: verification is coming soon.
- Business-to-business use only. Follow anti-spam law (CAN-SPAM in the US): no
  consumer lists, honest subject lines, a working unsubscribe.

## Good recipes

- Local leads: `plek leads "<niche>" --near "<city>" --csv leads.csv`, then
  write a one-line personal opener per business from its name, rating and website.
- Competitor map: `plek search "<niche>" --near "<area>" --limit 100 --json`, then
  compare ratings and review counts and list who has no website.
- No-website finder: search a niche and keep the places with an empty `website`.
  These are prospects for web designers.
