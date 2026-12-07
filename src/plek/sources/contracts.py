"""Local businesses that won federal government contracts, from USAspending.gov (public, no key).

Two uses. Selling: a business that just won a contract is growing and spending (hiring, equipment,
insurance, bookkeeping). Sourcing: a business the government already buys from is a proven
supplier. We search contract awards to businesses in a city and roll them up to one row per
business: total won, how many awards, the latest one and which agencies.
"""

import re
from datetime import date, timedelta

import httpx

from plek.sources.dataforseo import SourceError
from plek.sources.new_businesses import naics_prefixes

API_URL = "https://api.usaspending.gov/api/v2/search/spending_by_award/"
CONTRACT_TYPES = ["A", "B", "C", "D"]  # contracts, purchase orders, delivery orders, definitive contracts
FIELDS = ["Recipient Name", "Recipient UEI", "Recipient Location", "Award Amount", "Start Date",
          "Awarding Agency", "Description", "NAICS", "generated_internal_id"]
PAGE_SIZE = 100
MAX_PAGES = 5  # 500 awards is plenty to fill one list
US_STATES = set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY "
                "NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR".split())


def parse_place(near: str) -> tuple[str | None, str] | None:
    """"Dallas, TX" -> ("Dallas", "TX"); "TX" -> (None, "TX"). None if there's no US state."""
    city, _, state = near.rpartition(",") if "," in near else ("", "", near)
    state = state.strip().upper()
    if state not in US_STATES:
        return None
    return (city.strip() or None, state)


def filters(query: str, near: str, since: date, until: date) -> dict:
    city, state = parse_place(near)
    location = {"country": "USA", "state": state, **({"city": city} if city else {})}
    result = {
        "award_type_codes": CONTRACT_TYPES,
        "time_period": [{"start_date": since.isoformat(), "end_date": until.isoformat()}],
        "recipient_locations": [location],
    }
    # The API takes industry codes of 2, 4 or 6 digits; anything else is a keyword search.
    codes = [p for p in (naics_prefixes(query) or []) if len(p) in (2, 4, 6)]
    words = re.sub(r"[^a-z0-9 ]", " ", query.lower()).split()
    if codes:
        result["naics_codes"] = {"require": codes}
    elif words:
        result["keywords"] = [" ".join(words)]
    return result


def by_business(awards: list[dict]) -> list[dict]:
    """One row per business, newest award first."""
    rows: dict[str, dict] = {}
    for award in awards:
        key = award.get("Recipient UEI") or award.get("Recipient Name") or ""
        place = award.get("Recipient Location") or {}
        amount = award.get("Award Amount") or 0
        naics = award.get("NAICS") or {}
        row = rows.setdefault(key, {
            "name": award.get("Recipient Name"), "uei": award.get("Recipient UEI"),
            "address": place.get("address_line1"), "city": (place.get("city_name") or "").title() or None,
            "region": place.get("state_code"), "postal_code": place.get("zip5"),
            "awards": 0, "total_usd": 0.0, "latest_award": None, "latest_description": None,
            "naics": naics.get("code"), "category": (naics.get("description") or "").capitalize() or None,
            "agencies": [], "award_url": None, "source": "usaspending",
        })
        row["awards"] += 1
        row["total_usd"] = round(row["total_usd"] + amount, 2)
        agency = award.get("Awarding Agency")
        if agency and agency not in row["agencies"]:
            row["agencies"].append(agency)
        started = award.get("Start Date")
        if started and (row["latest_award"] is None or started > row["latest_award"]):
            row["latest_award"], row["latest_description"] = started, award.get("Description")
            row["award_url"] = f"https://www.usaspending.gov/award/{award.get('generated_internal_id')}"
    return sorted(rows.values(), key=lambda r: r["latest_award"] or "", reverse=True)


class FederalContracts:
    def __init__(self, client: httpx.Client | None = None, today=date.today):
        self.client = client or httpx.Client(timeout=40)
        self.today = today

    def search(self, query: str, near: str, days: int, limit: int) -> list[dict]:
        """Businesses in `near` that won federal contracts in the last `days` days."""
        if parse_place(near) is None:
            raise SourceError(f"give a US city and state, like 'Dallas, TX' (got {near!r})")
        until = self.today()
        body = {"filters": filters(query, near, until - timedelta(days=days), until), "fields": FIELDS,
                "limit": PAGE_SIZE, "sort": "Start Date", "order": "desc", "page": 1}
        awards: list[dict] = []
        try:
            for page in range(1, MAX_PAGES + 1):
                response = self.client.post(API_URL, json={**body, "page": page})
                response.raise_for_status()
                data = response.json()
                awards += data.get("results") or []
                if len(by_business(awards)) >= limit or not (data.get("page_metadata") or {}).get("hasNext"):
                    break
        except (httpx.HTTPError, ValueError) as error:
            raise SourceError(f"USAspending failed: {error}") from error
        return by_business(awards)[:limit]
