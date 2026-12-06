"""Businesses that just opened, from city open data (Socrata APIs, public, no key needed).

A new business needs a website, insurance, an accountant, signage, marketing: it's the strongest
sales trigger there is. These cities publish every new registration with its start date:

- Los Angeles: Office of Finance business tax registrations (owner name when there's a DBA).
- San Francisco: Treasurer & Tax Collector registered business locations (owner name).
- Chicago: business licenses, new issues only.
"""

import re
from dataclasses import dataclass
from datetime import date, timedelta

import httpx

from plek.sources.dataforseo import SourceError


@dataclass(frozen=True)
class City:
    name: str
    url: str
    started: str  # the column with the start date
    where: str  # extra filter that every row must pass ("" for none)
    text_fields: tuple[str, ...]  # columns a keyword search looks in
    naics_field: str | None  # column with the industry code, if any


CITIES = {
    "los angeles": City(
        "Los Angeles", "https://data.lacity.org/resource/6rrh-rzua.json", "location_start_date", "",
        ("primary_naics_description", "dba_name", "business_name"), "naics",
    ),
    "san francisco": City(
        "San Francisco", "https://data.sf.gov/resource/g8m3-pdis.json", "location_start_date", "",
        ("dba_name", "ownership_name", "lic_code_description"), "self_reported_naics_code",
    ),
    "chicago": City(
        "Chicago", "https://data.cityofchicago.org/resource/uupf-x98q.json", "license_start_date", "application_type = 'ISSUE'",
        ("business_activity", "license_description", "doing_business_as_name", "legal_name"), None,
    ),
}
ALIASES = {"la": "los angeles", "sf": "san francisco", "chi": "chicago"}

# Common asks and the industry code (NAICS) prefixes that cover them. Anything else is a word search.
NAICS: dict[str, list[str]] = {
    "restaurant": ["7225"], "cafe": ["722515"], "coffee": ["722515"], "bar": ["7224"], "food truck": ["722330"],
    "bakery": ["311811", "445291"], "catering": ["722320"],
    "contractor": ["236", "238"], "construction": ["236", "237", "238"], "roofer": ["238160"], "roofing": ["238160"],
    "plumber": ["238220"], "plumbing": ["238220"], "hvac": ["238220"], "electrician": ["238210"], "painter": ["238320"],
    "landscap": ["561730"], "cleaning": ["561720"], "janitorial": ["561720"], "moving": ["484210"], "trucking": ["484"],
    "salon": ["812112"], "barber": ["812111"], "nail": ["812113"], "beauty": ["8121"], "spa": ["812199", "8121"],
    "gym": ["713940"], "fitness": ["713940"], "dentist": ["621210"], "dental": ["621210"], "medical": ["621"],
    "doctor": ["6211"], "chiropract": ["621310"], "therap": ["6213", "6214"],
    "auto repair": ["8111"], "mechanic": ["8111"], "car wash": ["811192"],
    "real estate": ["531"], "realtor": ["531210"], "property management": ["531311", "531312"],
    "lawyer": ["5411"], "attorney": ["5411"], "law firm": ["5411"], "accountant": ["5412"], "accounting": ["5412"],
    "bookkeep": ["541219"], "consult": ["5416"], "software": ["5415", "5112"], "marketing": ["5418"],
    "insurance": ["5242"], "retail": ["44", "45"], "store": ["44", "45"], "ecommerce": ["4541", "4551"],
    "photograph": ["541921", "541922"], "design": ["5414"], "daycare": ["624410"], "child care": ["624410"],
    "pet": ["812910", "541940"], "veterinar": ["541940"],
}


def find_city(near: str) -> City | None:
    key = re.sub(r",.*$", "", near).strip().lower()  # "San Francisco, CA" -> "san francisco"
    return CITIES.get(ALIASES.get(key, key))


def naics_prefixes(query: str) -> list[str] | None:
    q = f" {query.lower()} "
    for word, prefixes in NAICS.items():
        if word in q:
            return prefixes
    return None


def where_clause(city: City, query: str, since: date, until: date) -> str:
    """The SoQL filter. Only [a-z0-9 ] from the query ever reaches it, so nothing can be injected."""
    clauses = [f"{city.started} >= '{since.isoformat()}'", f"{city.started} <= '{until.isoformat()}T23:59:59'"]
    if city.where:
        clauses.append(city.where)
    words = re.sub(r"[^a-z0-9 ]", " ", query.lower()).split()
    prefixes = naics_prefixes(query)
    if words:
        if prefixes and city.naics_field:
            clauses.append("(" + " OR ".join(f"starts_with({city.naics_field}, '{p}')" for p in prefixes) + ")")
        else:
            word = max(words, key=len).upper()
            clauses.append("(" + " OR ".join(f"upper({field}) like '%{word}%'" for field in city.text_fields) + ")")
    return " AND ".join(clauses)


def to_row(city: City, raw: dict) -> dict:
    """One new business in our shape, whichever city it came from."""
    started = (raw.get(city.started) or "")[:10] or None
    if city.name == "Chicago":
        name = raw.get("doing_business_as_name") or raw.get("legal_name")
        return {
            "name": name, "legal_name": raw.get("legal_name"), "owner": None,
            "address": raw.get("address"), "city": (raw.get("city") or "").title() or None, "region": raw.get("state"),
            "postal_code": raw.get("zip_code"), "category": raw.get("business_activity") or raw.get("license_description"),
            "naics": None, "started": started, "source": "chicago_business_licenses",
        }
    if city.name == "Los Angeles":
        dba = raw.get("dba_name")
        return {
            "name": dba or raw.get("business_name"), "legal_name": raw.get("business_name"),
            # With a DBA, the registered name is often the owner's own name.
            "owner": raw.get("business_name") if dba else None,
            "address": raw.get("street_address"), "city": (raw.get("city") or "").title() or None, "region": "CA",
            "postal_code": raw.get("zip_code"), "category": raw.get("primary_naics_description"),
            "naics": raw.get("naics"), "started": started, "source": "los_angeles_business_registrations",
        }
    return {
        "name": raw.get("dba_name") or raw.get("ownership_name"), "legal_name": raw.get("ownership_name"),
        "owner": raw.get("ownership_name"),
        "address": raw.get("full_business_address"), "city": raw.get("city"), "region": raw.get("state"),
        "postal_code": raw.get("business_zip"), "category": raw.get("lic_code_description"),
        "naics": raw.get("self_reported_naics_code"), "started": started, "source": "san_francisco_registered_businesses",
    }


class NewBusinesses:
    def __init__(self, client: httpx.Client | None = None, today=date.today):
        self.client = client or httpx.Client(timeout=30)
        self.today = today

    def search(self, query: str, near: str, days: int, limit: int) -> list[dict]:
        """Businesses in `near` that started in the last `days` days, newest first."""
        city = find_city(near)
        if city is None:
            raise SourceError(f"no new-business data for {near!r}; covered: {', '.join(c.name for c in CITIES.values())}")
        until = self.today()
        params = {"$where": where_clause(city, query, until - timedelta(days=days), until), "$order": f"{city.started} DESC", "$limit": str(limit)}
        try:
            response = self.client.get(city.url, params=params)
            response.raise_for_status()
            return [to_row(city, raw) for raw in response.json()]
        except (httpx.HTTPError, ValueError) as error:
            raise SourceError(f"{city.name} open data failed: {error}") from error
