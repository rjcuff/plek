"""Counts for the city x category pages on the website (web/app/leads).

For each business type and city it counts the places in the open map data, and how many have a
website, a phone and an email, so every page shows real numbers. Run after a data refresh:
    python scripts/export_local_pages.py --data data
"""

import argparse
import json
import re
from pathlib import Path

from plek.sources.overture import Overture, category_matches

# (query plek searches for, plural shown on the page). Trades and practices that buy leads most.
KINDS = [
    ("roofer", "roofers"), ("plumber", "plumbers"), ("hvac", "HVAC companies"), ("landscaping", "landscapers"),
    ("auto repair", "auto repair shops"), ("dentist", "dentists"), ("chiropractor", "chiropractors"),
    ("med spa", "med spas"), ("lawyer", "lawyers"), ("real estate agent", "real estate agents"),
]

CITIES = ["Houston, TX", "Dallas, TX", "Phoenix, AZ", "Atlanta, GA", "Miami, FL"]
SAMPLES = 6  # business names shown on each page
# Websites that aren't the business's own, so they make a poor example.
NOT_OWN_SITE = ("youtu", "facebook.", "instagram.", "linktr.ee", "yelp.", "google.", "sites.google")


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def sample(name: str, website: str, has_phone: bool, has_socials: bool) -> dict:
    """One business as the site shows it: name, website domain, and what else plek has for it."""
    domain = re.sub(r"^(https?://)?(www\.)?", "", website or "").split("/")[0].lower()
    return {"name": name, "domain": domain, "phone": bool(has_phone), "socials": bool(has_socials)}


def distinct(samples: list[dict]) -> list[dict]:
    """Drop repeats: chains list the same name or website many times."""
    seen: set[str] = set()
    kept = []
    for s in samples:
        keys = {s["name"].lower(), s["domain"]}
        if not keys & seen and not s["domain"].startswith(NOT_OWN_SITE):
            kept.append(s)
            seen |= keys
    return kept


def count(overture: Overture, query: str, near: str) -> dict:
    xmin, xmax, ymin, ymax = overture.find_area(near)
    cats = [c for c in overture.categories() if category_matches(query, c)]
    with overture.connect() as con:
        total, website, phone, email = con.execute(
            """
            SELECT count(*), count(website), count(phone), count(*) FILTER (WHERE len(emails) > 0)
            FROM read_parquet(?)
            WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?
              AND (category IN (SELECT unnest(?::VARCHAR[])) OR taxonomy IN (SELECT unnest(?::VARCHAR[]))
                   OR name ILIKE ?)
            """,
            [overture.places_path, ymin, ymax, xmin, xmax, cats, cats, f"%{query}%"],
        ).fetchone()
        names = con.execute(
            """
            SELECT name, website, phone IS NOT NULL, len(socials) > 0 FROM read_parquet(?)
            WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?
              AND (category IN (SELECT unnest(?::VARCHAR[])) OR taxonomy IN (SELECT unnest(?::VARCHAR[])))
              AND website IS NOT NULL
            ORDER BY confidence DESC, id
            LIMIT ?
            """,
            [overture.places_path, ymin, ymax, xmin, xmax, cats, cats, SAMPLES * 10],
        ).fetchall()
    return {"total": total, "website": website, "phone": phone, "email": email, "samples": distinct([sample(*n) for n in names])[:SAMPLES]}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data")
    parser.add_argument("--out", default="web/lib/local-pages.json")
    args = parser.parse_args()

    overture = Overture(args.data)
    pages = []
    for query, plural in KINDS:
        for near in CITIES:
            counts = count(overture, query, near)
            print(f"{counts['total']:>7}  {query} / {near}", flush=True)
            if counts["total"] < 20:
                continue  # too few for a useful page
            city, state = near.split(", ")
            pages.append({"slug": f"{slug(plural)}-{slug(city)}-{state.lower()}", "query": query, "plural": plural,
                          "city": city, "state": state, **counts})
    Path(args.out).write_text(json.dumps(pages, indent=1) + "\n")
    print(f"{len(pages)} pages -> {args.out}")


if __name__ == "__main__":
    main()
