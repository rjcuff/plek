"""The one shape every data source is turned into, and de-duplication.

Each source (DataForSEO, Foursquare, Overture, ...) has its own field names.
Sources convert their results into `Place`, so the API, the CLI and the
agents only ever see one format.
"""

import re
from dataclasses import asdict, dataclass, field


@dataclass
class Place:
    name: str
    source: str
    address: str | None = None
    city: str | None = None
    region: str | None = None
    postal_code: str | None = None
    country: str | None = None
    phone: str | None = None
    website: str | None = None
    domain: str | None = None
    category: str | None = None
    categories: list[str] = field(default_factory=list)
    rating: float | None = None
    review_count: int | None = None
    latitude: float | None = None
    longitude: float | None = None
    google_place_id: str | None = None
    google_cid: str | None = None
    is_claimed: bool | None = None
    overture_id: str | None = None
    # Contacts the source already knows (Overture has emails for about half
    # its places). Only /v1/leads returns these; /v1/places leaves them out,
    # because contact details are what leads are priced for.
    emails: list[str] = field(default_factory=list)
    social_links: list[str] = field(default_factory=list)

    def to_dict(self, with_contacts: bool = False) -> dict:
        data = asdict(self)
        if not with_contacts:
            del data["emails"], data["social_links"]
        return data


def phone_digits(phone: str | None) -> str:
    """'+1 (602) 555-0101' -> '6025550101' (last 10 digits, so +1 doesn't matter)."""
    digits = re.sub(r"\D", "", phone or "")
    return digits[-10:]


def name_key(name: str) -> str:
    """'Smile Dental, LLC' -> 'smiledentalllc'. Loose on purpose."""
    return re.sub(r"[^a-z0-9]", "", name.lower())


def dedupe_key(place: Place) -> str:
    # The Google place ID is the most reliable identity when we have it.
    if place.google_place_id:
        return "gpid:" + place.google_place_id
    # Otherwise the same name at the same phone number is the same business.
    return "name:" + name_key(place.name) + "|" + phone_digits(place.phone)


def dedupe(places: list[Place]) -> list[Place]:
    """Drop repeats, keeping the first one seen (sources are ordered best-first)."""
    seen: set[str] = set()
    unique: list[Place] = []
    for place in places:
        key = dedupe_key(place)
        if key in seen:
            continue
        seen.add(key)
        unique.append(place)
    return unique
