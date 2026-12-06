"""The NPI Registry: the free US government list of healthcare providers (https://npiregistry.cms.hhs.gov).

For healthcare leads (dentists, chiropractors, med spas...) it adds the practice's NPI number, its
legal name and specialty, and its authorized official: usually the owner or practice manager, with a
title and phone. That's a decision-maker name, which websites rarely give.

The API can't search by phone, so we list the practices in each lead's ZIP code (by specialty when
we know it) and match each lead to one: same phone, or same street number and a shared name word.
"""

import re
from concurrent.futures import ThreadPoolExecutor

import httpx

API_URL = "https://npiregistry.cms.hhs.gov/api/"
PAGE = 200  # the API's largest page
MAX_SKIP = 1000  # the API won't skip further than this

# Words in a query that mean healthcare, and the specialty searches that cover them. An empty
# list means "list every practice in the ZIP": slower, but it finds anyone.
SPECIALTIES: dict[str, list[str]] = {
    "dent": ["dent*", "Dental", "clinic/center*"],
    "orthodont": ["orthodont*", "dent*"],
    "chiropract": ["chiropract*"],
    "optometr": ["optometr*", "ophthalmolog*"],
    "eye doctor": ["optometr*", "ophthalmolog*"],
    "dermatolog": ["dermatolog*", "clinic/center*"],
    "physical therap": ["physical therap*"],
    "pediatr": ["pediatr*", "clinic/center*"],
    "podiatr": ["podiatr*"],
    "pharmac": ["pharmac*"],
    "urgent care": ["clinic/center*"],
    "med spa": [],
    "medspa": [],
    "doctor": [],
    "physician": [],
    "clinic": [],
    "medical": [],
    "therap": [],
    "counsel": [],
    "psych": [],
    "audiolog": [],
    "hearing": [],
    "acupunct": [],
    "iv ": [],
}

# Words that say nothing about which practice it is.
GENERIC = {
    "the", "and", "of", "at", "llc", "pllc", "pc", "plc", "pa", "ltd", "inc", "lp", "llp", "dds", "dmd", "md",
    "do", "dental", "dentistry", "dentist", "clinic", "center", "medical", "family", "care", "health",
    "group", "associates", "services", "practice", "office", "spa", "med", "wellness",
}


def specialties_for(query: str) -> list[str] | None:
    """The specialty searches for a query; [] for "healthcare, search the whole ZIP"; None if not healthcare."""
    q = f" {query.lower()} "
    for word, specialties in SPECIALTIES.items():
        if word in q:
            return specialties
    return None


def digits(text: str | None) -> str:
    only = re.sub(r"\D", "", text or "")
    return only[-10:]


def street_number(address: str | None) -> str:
    match = re.match(r"\s*(\d+)", address or "")
    return match.group(1) if match else ""


def name_words(name: str | None) -> set[str]:
    return {w for w in re.split(r"[^a-z0-9]+", (name or "").lower()) if w and w not in GENERIC and len(w) > 1}


def parse_provider(result: dict) -> dict | None:
    """One NPI organization in our shape, or None if it has no practice location."""
    location = next((a for a in result.get("addresses", []) if a.get("address_purpose") == "LOCATION"), None)
    if not location:
        return None
    basic = result.get("basic", {})
    primary = next((t for t in result.get("taxonomies", []) if t.get("primary")), None)
    official = " ".join(filter(None, [basic.get("authorized_official_first_name"), basic.get("authorized_official_last_name")])).title()
    names = [basic.get("organization_name")] + [o.get("organization_name") for o in result.get("other_names", [])]
    return {
        "number": str(result.get("number", "")),
        "legal_name": basic.get("organization_name"),
        "taxonomy": primary.get("desc") if primary else None,
        "official": {
            "name": official or None,
            "title": basic.get("authorized_official_title_or_position") or None,
            "phone": basic.get("authorized_official_telephone_number") or None,
        },
        # Used for matching only, left out of the lead.
        "_phone": digits(location.get("telephone_number")),
        "_street_number": street_number(location.get("address_1")),
        "_names": set().union(*(name_words(n) for n in names if n)),
    }


def best_match(row: dict, providers: list[dict]) -> dict | None:
    """The practice this lead is: same phone first, else same street number and a shared name word."""
    phones = {digits(p) for p in [row.get("phone"), *(row.get("phones") or [])] if digits(p)}
    words = name_words(row.get("name"))
    number = street_number(row.get("address"))

    by_phone = [p for p in providers if p["_phone"] and p["_phone"] in phones]
    if by_phone:
        return max(by_phone, key=lambda p: len(p["_names"] & words))
    by_address = [p for p in providers if number and p["_street_number"] == number and p["_names"] & words]
    return max(by_address, key=lambda p: len(p["_names"] & words)) if by_address else None


def public(provider: dict) -> dict:
    return {k: v for k, v in provider.items() if not k.startswith("_")}


class NPI:
    def __init__(self, client: httpx.Client | None = None):
        self.client = client or httpx.Client(timeout=20)
        self.cache: dict[tuple[str, str], list[dict]] = {}

    def fetch(self, postal_code: str, specialty: str) -> list[dict]:
        """Every NPI organization at a ZIP code (with this specialty, if given). Failures give []."""
        key = (postal_code, specialty)
        if key in self.cache:
            return self.cache[key]
        providers: list[dict] = []
        params = {"version": "2.1", "enumeration_type": "NPI-2", "postal_code": postal_code, "limit": PAGE}
        if specialty:
            params["taxonomy_description"] = specialty
        for skip in range(0, MAX_SKIP + 1, PAGE):
            try:
                response = self.client.get(API_URL, params={**params, "skip": skip})
                response.raise_for_status()
                results = response.json().get("results") or []
            except (httpx.HTTPError, ValueError):
                break
            providers.extend(p for p in map(parse_provider, results) if p)
            if len(results) < PAGE:
                break
        self.cache[key] = providers
        return providers

    def add_to(self, rows: list[dict], query: str) -> None:
        """Set row["npi"] on each healthcare lead: the matching practice, or None. Other queries are left alone."""
        specialties = specialties_for(query)
        if specialties is None:
            return
        searches = sorted({(row["postal_code"][:5], s) for row in rows if row.get("postal_code") for s in (specialties or [""])})
        with ThreadPoolExecutor(max_workers=8) as pool:
            found = dict(zip(searches, pool.map(lambda key: self.fetch(*key), searches)))
        for row in rows:
            zip5 = (row.get("postal_code") or "")[:5]
            candidates = [p for (z, _), providers in found.items() if z == zip5 for p in providers]
            match = best_match(row, candidates)
            row["npi"] = public(match) if match else None
