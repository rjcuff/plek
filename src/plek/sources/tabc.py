"""Texas liquor licenses from the Texas Alcoholic Beverage Commission (TABC), through the state's
open data portal (https://data.texas.gov/d/7hf9-qc9f, public, no key needed).

For Texas bars, restaurants and stores that sell alcohol it adds the license: type, owner (the
company or person who holds it), when it was first issued and when it expires. A license issued
in the last few weeks usually means a place that just opened or is about to.

Matching reuses the Texas trade-license rules (plek.sources.tdlr): TABC has no phone numbers, so
a close name plus the same street number or city.
"""

import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime

import httpx

from plek.sources.tdlr import best_match, in_texas, name_words

API_URL = "https://data.texas.gov/resource/7hf9-qc9f.json"
FIELDS = "license_id,license_type,trade_name,owner,address,city,primary_status,original_issue_date,expiration_date"

# Words in a query that mean places that sell alcohol.
DRINKS = ("restaurant", "bar", "pub", "brewery", "breweries", "brewpub", "winery", "wineries", "wine", "tavern", "lounge",
          "grill", "cafe", "bistro", "liquor", "beer", "cocktail", "taproom", "cantina", "pizza", "pizzeria", "taco",
          "taqueria", "sushi", "steakhouse", "club", "nightclub",
          "hotel", "golf", "venue", "event", "catering", "convenience", "gas station", "grocery", "food")

LICENSE_TYPES = {
    "MB": "Mixed Beverage Permit",
    "BG": "Wine and Beer Retailer's Permit (on premises)",
    "BQ": "Wine and Beer Retailer's Off-Premise Permit",
    "Q": "Package Store Permit",
    "BE": "Beer Retailer's On-Premise License",
}


def sells_alcohol(query: str) -> bool:
    q = f" {query.lower()} "
    # Whole words, plural allowed: "bars" yes, "barber" no.
    return any(re.search(rf"\b{re.escape(word)}(?:s|es)?\b", q) for word in DRINKS)


def day(text: str | None) -> date | None:
    try:
        return datetime.fromisoformat((text or "")[:10]).date()
    except ValueError:
        return None


def as_license_row(lic: dict) -> dict:
    """TABC's columns in the shape tdlr.best_match reads."""
    return {**lic, "business_name": lic.get("trade_name"), "business_address_line1": lic.get("address"),
            "business_city_state_zip": f"{lic.get('city') or ''} TX"}


def public(lic: dict, today: date) -> dict:
    expires = day(lic.get("expiration_date"))
    code = lic.get("license_type")
    return {
        "state": "TX",
        "authority": "TABC",
        "type": code,
        "type_name": LICENSE_TYPES.get(code),
        "number": lic.get("license_id"),
        "name": lic.get("trade_name"),
        "owner": lic.get("owner"),
        "issued": (lic.get("original_issue_date") or "")[:10] or None,
        "expires": expires.isoformat() if expires else None,
        "status": lic.get("primary_status"),
        "active": lic.get("primary_status") == "Active" and (expires is None or expires >= today),
    }


class TexasLiquorLicenses:
    def __init__(self, client: httpx.Client | None = None, today=date.today):
        self.client = client or httpx.Client(timeout=20)
        self.today = today

    def search(self, row: dict) -> list[dict]:
        """Licenses whose name has the lead's most distinctive word, in its city. Failures give []."""
        words = sorted(name_words(row.get("name")), key=len, reverse=True)
        city = re.sub(r"[^A-Z ]", "", (row.get("city") or "").upper()).strip()
        if not words or not city:
            return []
        where = f"upper(trade_name) like '%{words[0].upper()}%' AND upper(city) = '{city}'"  # [a-z0-9] and [A-Z ] only
        try:
            response = self.client.get(API_URL, params={"$select": FIELDS, "$where": where, "$limit": "50"})
            response.raise_for_status()
            return [as_license_row(lic) for lic in response.json()]
        except (httpx.HTTPError, ValueError):
            return []

    def add_to(self, rows: list[dict], query: str) -> None:
        """Set row["liquor_license"] on each Texas lead when the query is about places that sell alcohol."""
        if not sells_alcohol(query):
            return
        texas = [row for row in rows if in_texas(row)]
        with ThreadPoolExecutor(max_workers=8) as pool:
            found = list(pool.map(self.search, texas))
        today = self.today()
        for row, licenses in zip(texas, found):
            # Prefer active licenses when a place has had several.
            active = [lic for lic in licenses if lic.get("primary_status") == "Active"]
            match = best_match(row, active) or best_match(row, licenses)
            row["liquor_license"] = public(match, today) if match else None
