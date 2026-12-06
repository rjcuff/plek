"""Texas trade licenses from the Texas Department of Licensing and Regulation (TDLR), through the
state's open data portal (https://data.texas.gov/d/7358-krk7, public, no key needed).

For Texas leads in a licensed trade (HVAC, electricians, salons, appliance installers) it adds the
state license: number, type, the license holder's name and when it expires. The holder is often
the owner, and an expired license is a sales opening of its own.

Electrical contractors and salons come with a phone and street address, so we match on those.
HVAC licenses only carry the business name and county, so there we need a strict name match.
"""

import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime

import httpx

from plek.sources.npi import digits, street_number

API_URL = "https://data.texas.gov/resource/7358-krk7.json"
FIELDS = ",".join([
    "license_type", "license_number", "business_name", "owner_name", "business_telephone",
    "business_address_line1", "business_city_state_zip", "license_expiration_date_mmddccyy",
])

# Words in a query, and the business license types they mean.
TRADES: dict[str, list[str]] = {
    "hvac": ["A/C Contractor"],
    "air condition": ["A/C Contractor"],
    "heating": ["A/C Contractor"],
    "a/c": ["A/C Contractor"],
    "ac repair": ["A/C Contractor"],
    "electric": ["Electrical Contractor", "Electrical Sign Contractor"],
    "appliance": ["Appliance Installation Contractor"],
    "salon": ["Full Service Establishment", "Mini Establishment"],
    "hair": ["Full Service Establishment", "Mini Establishment"],
    "beauty": ["Full Service Establishment", "Mini Establishment"],
    "barber": ["Full Service Establishment", "Mini Establishment"],
    "nail": ["Manicurist Establishment", "Manicurist/Esthetician Establishment", "Full Service Establishment"],
    "lash": ["Eyelash Extension Establishment", "Full Service Establishment"],
    "esthetic": ["Esthetician Establishment", "Manicurist/Esthetician Establishment", "Full Service Establishment"],
    "skin care": ["Esthetician Establishment", "Manicurist/Esthetician Establishment"],
}

# Words that say nothing about which business it is.
GENERIC = {
    "the", "and", "of", "llc", "inc", "co", "corp", "company", "ltd", "lp", "pllc", "dba", "services", "service",
    "heating", "air", "conditioning", "cooling", "ac", "hvac", "mechanical", "electric", "electrical", "electrician",
    "salon", "hair", "beauty", "barber", "barbershop", "shop", "nails", "nail", "spa", "studio", "lash", "lashes",
    "appliance", "repair", "plumbing", "contractor", "contractors", "contracting", "texas", "tx", "dallas", "houston", "austin", "san", "antonio", "fort", "worth",
}


def license_types_for(query: str) -> list[str] | None:
    """The license types a query is about, or None if it isn't a licensed trade we cover."""
    q = f" {query.lower()} "
    for word, types in TRADES.items():
        if word in q:
            return types
    return None


def name_words(name: str | None) -> set[str]:
    """The words that tell businesses apart. Single letters stay ("D & D" isn't "A&G");
    numbers go ("SUPERCUTS TX 1437" is a store number)."""
    return {w for w in re.split(r"[^a-z0-9]+", (name or "").lower()) if w and w not in GENERIC and not w.isdigit()}


def expires(text: str | None) -> date | None:
    try:
        return datetime.strptime(text or "", "%m/%d/%Y").date()
    except ValueError:
        return None


def city_of(city_state_zip: str | None) -> str:
    """"DALLAS TX 75220-1402" -> "dallas"."""
    match = re.match(r"\s*(.+?)\s+TX\b", city_state_zip or "", re.IGNORECASE)
    return match.group(1).lower() if match else ""


def overlap(a: set[str], b: set[str]) -> float:
    """Shared words over all words (Jaccard): 1.0 for the same name, 0.5 for half."""
    return len(a & b) / len(a | b) if a and b else 0.0


def best_match(row: dict, licenses: list[dict]) -> dict | None:
    """Same phone first. Else a close name: 60% of the distinctive words shared, one of them
    4+ letters, and the same street number or city. HVAC licenses have no address, so there the
    names must nearly agree (three quarters of the words) and have two distinctive words."""
    phones = {digits(p) for p in [row.get("phone"), *(row.get("phones") or [])] if digits(p)}
    by_phone = [lic for lic in licenses if digits(lic.get("business_telephone")) in phones]
    if by_phone:
        return by_phone[0]
    words = name_words(row.get("name"))
    if not any(len(w) >= 4 for w in words):
        return None  # "Mr. Electric" leaves only "mr": too little to go on
    best, best_score = None, 0.0
    for lic in licenses:
        score = overlap(words, name_words(lic.get("business_name")))
        if lic.get("business_address_line1") or lic.get("business_city_state_zip"):
            number = street_number(row.get("address"))
            same_place = (number and number == street_number(lic.get("business_address_line1"))) or (
                city_of(lic.get("business_city_state_zip")) == (row.get("city") or "").lower()
            )
            good = score >= 0.6 and same_place
        else:
            good = score >= 0.75 and len(words) >= 2
        if good and score > best_score:
            best, best_score = lic, score
    return best


def in_texas(row: dict) -> bool:
    """Sources write the state as "TX", "US-TX" or "Texas"; the address is the fallback."""
    region = (row.get("region") or "").upper().removeprefix("US-")
    return region in ("TX", "TEXAS") or bool(re.search(r",\s*TX\b", row.get("address") or ""))


def public(lic: dict, today: date) -> dict:
    expiry = expires(lic.get("license_expiration_date_mmddccyy"))
    return {
        "state": "TX",
        "authority": "TDLR",
        "type": lic.get("license_type"),
        "number": lic.get("license_number"),
        "name": lic.get("business_name"),
        "holder": lic.get("owner_name"),
        "expires": expiry.isoformat() if expiry else None,
        "active": expiry >= today if expiry else None,
    }


class TexasLicenses:
    def __init__(self, client: httpx.Client | None = None, today=date.today):
        self.client = client or httpx.Client(timeout=20)
        self.today = today

    def search(self, types: list[str], row: dict) -> list[dict]:
        """Licenses of these types with the lead's phone, or with its most distinctive name word. Failures give []."""
        type_list = ", ".join(f"'{t}'" for t in types)
        clauses = []
        phone = digits(row.get("phone"))
        if phone:
            clauses.append(f"business_telephone = '{phone}'")
        words = sorted(name_words(row.get("name")), key=len, reverse=True)
        if words:
            clauses.append(f"upper(business_name) like '%{words[0].upper()}%'")  # words are [a-z0-9] only
        if not clauses:
            return []
        params = {"$select": FIELDS, "$where": f"license_type in ({type_list}) AND ({' OR '.join(clauses)})", "$limit": "50"}
        try:
            response = self.client.get(API_URL, params=params)
            response.raise_for_status()
            return response.json()
        except (httpx.HTTPError, ValueError):
            return []

    def add_to(self, rows: list[dict], query: str) -> None:
        """Set row["license"] on each Texas lead in a licensed trade: the matching license, or None."""
        types = license_types_for(query)
        if types is None:
            return
        texas = [row for row in rows if in_texas(row)]
        with ThreadPoolExecutor(max_workers=8) as pool:
            found = list(pool.map(lambda row: self.search(types, row), texas))
        today = self.today()
        for row, licenses in zip(texas, found):
            match = best_match(row, licenses)
            row["license"] = public(match, today) if match else None
