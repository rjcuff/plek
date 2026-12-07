"""Restaurant health inspections from city and county open data (Socrata APIs, public, no key).

For food businesses it adds the latest inspection: date, result, grade or score and the first few
violations. A failed or low-scoring inspection is a reason to call for pest control, cleaning,
food safety training or consulting.

- Chicago: Department of Public Health food inspections (ZIP codes 606xx).
- King County, WA (Seattle and around): Public Health food inspections (ZIP codes 980xx and 981xx).
- New York City: DOHMH restaurant inspections (ZIP codes 100-104, 110-114, 116).

Each source keeps one row per violation, so we group rows into inspections. Matching uses the
same name rules as the Texas licenses (plek.sources.tdlr): a close name plus the same street number.
"""

import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

import httpx

from plek.sources.tdlr import best_match, name_words

FOOD = ("restaurant", "cafe", "coffee", "bakery", "pizza", "pizzeria", "taco", "taqueria", "sushi", "bar", "pub",
        "deli", "food", "catering", "caterer", "diner", "grill", "bistro", "kitchen", "burger", "brewery", "tavern",
        "steakhouse", "bbq", "barbecue", "ramen", "noodle", "juice", "ice cream", "donut", "bagel", "food truck")


@dataclass(frozen=True)
class Authority:
    name: str
    url: str
    zip_field: str
    name_field: str
    date_field: str
    zip_prefixes: tuple[str, ...]


CHICAGO = Authority("Chicago Department of Public Health", "https://data.cityofchicago.org/resource/4ijn-s7e5.json",
                    "zip", "dba_name", "inspection_date", ("606",))
KING_COUNTY = Authority("Public Health - Seattle & King County", "https://data.kingcounty.gov/resource/r878-4sxa.json",
                        "zip_code", "name", "inspection_date", ("980", "981"))
NEW_YORK = Authority("NYC Department of Health", "https://data.cityofnewyork.us/resource/43nn-pn8j.json",
                     "zipcode", "dba", "inspection_date", ("100", "101", "102", "103", "104", "110", "111", "112", "113", "114", "116"))
AUTHORITIES = (CHICAGO, KING_COUNTY, NEW_YORK)


def serves_food(query: str) -> bool:
    q = f" {query.lower()} "
    return any(re.search(rf"\b{re.escape(word)}(?:s|es)?\b", q) for word in FOOD)


def zip5(row: dict) -> str:
    return re.sub(r"\D", "", row.get("postal_code") or "")[:5]


def authority_for(row: dict) -> Authority | None:
    code = zip5(row)
    if len(code) != 5:
        return None
    return next((a for a in AUTHORITIES if code.startswith(a.zip_prefixes)), None)


def address_of(authority: Authority, raw: dict) -> str:
    if authority is NEW_YORK:
        return f"{raw.get('building') or ''} {raw.get('street') or ''}".strip()
    return raw.get("address") or ""


def inspections(authority: Authority, raws: list[dict]) -> list[dict]:
    """Rows (one per violation) grouped into places, each with its latest inspection."""
    places: dict[tuple, dict] = {}
    for raw in raws:
        name = raw.get(authority.name_field) or raw.get("aka_name") or ""
        address = address_of(authority, raw)
        place = places.setdefault((name.upper(), address.upper()), {
            "business_name": name, "business_address_line1": address, "business_telephone": raw.get("phone"),
            "business_city_state_zip": "", "rows": [],
        })
        place["rows"].append(raw)
    for place in places.values():
        latest = max((r.get(authority.date_field) or "") for r in place["rows"])
        place["latest"] = [r for r in place["rows"] if (r.get(authority.date_field) or "") == latest]
    return list(places.values())


def violations(authority: Authority, rows: list[dict]) -> list[str]:
    if authority is CHICAGO:
        text = rows[0].get("violations") or ""
        found = [v.split(" - Comments:")[0].strip() for v in text.split("|")]
    else:
        found = [r.get("violation_description") for r in rows]
    unique = []
    for v in found:
        if v and v not in unique:
            unique.append(v[:160])
    return unique[:3]


def public(authority: Authority, place: dict) -> dict:
    rows = place["latest"]
    first = rows[0]
    if authority is CHICAGO:
        result, grade, score, critical = first.get("results"), None, None, None
    elif authority is KING_COUNTY:
        result, grade, score, critical = first.get("inspection_result"), first.get("grade"), first.get("inspection_score"), None
    else:
        result, grade, score = first.get("action"), first.get("grade"), first.get("score")
        critical = any(r.get("critical_flag") == "Critical" for r in rows)
    return {
        "authority": authority.name,
        "name": place["business_name"],
        "date": (first.get(authority.date_field) or "")[:10] or None,
        "result": result,
        "grade": grade,
        "score": score,
        "critical": critical,
        "violations": violations(authority, rows),
    }


class Inspections:
    def __init__(self, client: httpx.Client | None = None):
        self.client = client or httpx.Client(timeout=20)

    def search(self, row: dict) -> tuple[Authority | None, list[dict]]:
        """Inspection rows for places with the lead's most distinctive name word, in its ZIP code."""
        authority = authority_for(row)
        words = sorted(name_words(row.get("name")), key=len, reverse=True)
        if authority is None or not words:
            return authority, []
        where = f"upper({authority.name_field}) like '%{words[0].upper()}%' AND {authority.zip_field} = '{zip5(row)}'"  # safe characters only
        params = {"$where": where, "$order": f"{authority.date_field} DESC", "$limit": "200"}
        for _ in range(2):  # these city services blip now and then: one retry
            try:
                response = self.client.get(authority.url, params=params)
                response.raise_for_status()
                return authority, response.json()
            except (httpx.HTTPError, ValueError):
                continue
        return authority, []

    def add_to(self, rows: list[dict], query: str) -> None:
        """Set row["inspection"] on food leads in covered areas: the latest inspection, or None."""
        if not serves_food(query):
            return
        covered = [row for row in rows if authority_for(row)]
        with ThreadPoolExecutor(max_workers=8) as pool:
            found = list(pool.map(self.search, covered))
        for row, (authority, raws) in zip(covered, found):
            match = best_match(row, inspections(authority, raws)) if raws else None
            row["inspection"] = public(authority, match) if match else None
