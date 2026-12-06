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

# (query plek searches for, plural shown on the page)
KINDS = [
    ("roofer", "roofers"), ("plumber", "plumbers"), ("electrician", "electricians"), ("hvac", "HVAC companies"),
    ("landscaping", "landscapers"), ("contractor", "contractors"), ("auto repair", "auto repair shops"),
    ("dentist", "dentists"), ("chiropractor", "chiropractors"), ("med spa", "med spas"),
    ("veterinarian", "veterinarians"), ("lawyer", "lawyers"), ("accountant", "accountants"),
    ("insurance agency", "insurance agencies"), ("real estate agent", "real estate agents"),
    ("restaurant", "restaurants"), ("cafe", "cafes"), ("gym", "gyms"), ("hair salon", "hair salons"),
    ("nail salon", "nail salons"),
]

CITIES = [
    "New York, NY", "Los Angeles, CA", "Chicago, IL", "Houston, TX", "Phoenix, AZ", "Philadelphia, PA",
    "San Antonio, TX", "San Diego, CA", "Dallas, TX", "Austin, TX", "Jacksonville, FL", "Fort Worth, TX",
    "Columbus, OH", "Charlotte, NC", "Indianapolis, IN", "San Francisco, CA", "Seattle, WA", "Denver, CO",
    "Nashville, TN", "Las Vegas, NV", "Atlanta, GA", "Miami, FL", "Tampa, FL", "Orlando, FL",
    "Boston, MA", "Portland, OR", "Minneapolis, MN", "Raleigh, NC", "Salt Lake City, UT", "Kansas City, MO",
]


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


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
    return {"total": total, "website": website, "phone": phone, "email": email}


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
