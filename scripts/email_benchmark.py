"""How often plek finds an email, on a fixed sample of real businesses from the open data.

Run before and after changing src/plek/enrich.py to see if the change helped:
    python scripts/email_benchmark.py --per-search 40
It fetches live websites, so results move a little from run to run.
"""

import argparse
import time
from collections import Counter

import httpx

from plek.enrich import enrich_many
from plek.sources.overture import Overture

SEARCHES = [
    ("roofer", "Dallas, TX"),
    ("dentist", "Phoenix, AZ"),
    ("med spa", "Miami, FL"),
    ("plumber", "Denver, CO"),
    ("hvac", "Atlanta, GA"),
    ("lawyer", "Chicago, IL"),
    ("landscaping", "Charlotte, NC"),
    ("auto repair", "Columbus, OH"),
]


def reason(error: str) -> str:
    """Group error messages into a few kinds."""
    for kind in ("robots", "timed out", "SSL", "403", "404", "not HTML", "Name or service", "nodename"):
        if kind.lower() in error.lower():
            return {"Name or service": "dns", "nodename": "dns"}.get(kind, kind)
    return error.split(":")[0]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data")
    parser.add_argument("--per-search", type=int, default=40)
    args = parser.parse_args()

    overture = Overture(args.data)
    sites: list[str] = []
    for query, near in SEARCHES:
        places = overture.search(query, near, args.per_search).places
        sites.extend(p.website for p in places if p.website)
    sites = list(dict.fromkeys(sites))

    started = time.time()
    with httpx.Client(http2=False) as client:
        results = enrich_many(sites, client, max_workers=16)

    reached = [c for c in results.values() if not c.error]
    with_email = [c for c in reached if c.emails]
    own_domain = [c for c in with_email if "@" in c.emails[0] and c.emails[0].split("@")[1] in c.website]
    errors = Counter(reason(c.error) for c in results.values() if c.error)

    print(f"sites            {len(sites)}")
    print(f"reached          {len(reached)} ({len(reached) / len(sites):.0%})")
    print(f"email found      {len(with_email)} ({len(with_email) / len(sites):.0%} of all, {len(with_email) / max(1, len(reached)):.0%} of reached)")
    print(f"own-domain first {len(own_domain)}")
    print(f"seconds          {time.time() - started:.0f}")
    print("errors           " + ", ".join(f"{k} {v}" for k, v in errors.most_common(8)))


if __name__ == "__main__":
    main()
