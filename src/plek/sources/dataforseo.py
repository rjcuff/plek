"""Google Maps results through DataForSEO's Maps SERP API (live mode).

Docs: https://docs.dataforseo.com/v3/serp/google/maps/live/advanced/
We go through DataForSEO instead of scraping Google ourselves: they run the
scraping infrastructure, and the cost is about $0.002 per 100 results.
"""

from dataclasses import dataclass

import httpx

from plek.places import Place

LIVE_URL = "https://api.dataforseo.com/v3/serp/google/maps/live/advanced"
UNITED_STATES = 2840  # DataForSEO location_code; plek starts US-only
MAX_DEPTH = 700  # DataForSEO's limit on results per call
OK = 20000  # DataForSEO's "Ok." status code


class SourceError(Exception):
    """The provider failed. The customer is not charged for this call."""


@dataclass
class SearchResult:
    places: list[Place]
    upstream_micro: int  # what the provider charged us


def build_task(query: str, near: str, limit: int) -> list[dict]:
    """The request body. Live mode takes exactly one task per call.

    We put the place in the keyword ("dentist in Phoenix, AZ") and pin the
    country, the same way a person searches Maps. That avoids needing exact
    DataForSEO location names like "Phoenix,Arizona,United States".
    """
    return [
        {
            "keyword": f"{query} in {near}",
            "location_code": UNITED_STATES,
            "language_code": "en",
            "depth": max(1, min(limit, MAX_DEPTH)),
        }
    ]


def parse_item(item: dict) -> Place | None:
    """Turn one DataForSEO item into a Place. Ads are skipped."""
    if item.get("type") != "maps_search":
        return None
    info = item.get("address_info") or {}
    rating = item.get("rating") or {}
    return Place(
        name=item.get("title") or "",
        source="dataforseo",
        address=item.get("address"),
        city=info.get("city"),
        region=info.get("region"),
        postal_code=info.get("zip"),
        country=info.get("country_code"),
        phone=item.get("phone"),
        website=item.get("url"),
        domain=item.get("domain"),
        category=item.get("category"),
        categories=[c for c in [item.get("category"), *(item.get("additional_categories") or [])] if c],
        rating=rating.get("value"),
        review_count=rating.get("votes_count"),
        latitude=item.get("latitude"),
        longitude=item.get("longitude"),
        google_place_id=item.get("place_id"),
        google_cid=item.get("cid"),
        is_claimed=item.get("is_claimed"),
    )


def parse_response(body: dict) -> SearchResult:
    if body.get("status_code") != OK:
        raise SourceError(f"dataforseo: {body.get('status_message')}")
    tasks = body.get("tasks") or []
    if not tasks or tasks[0].get("status_code") != OK:
        message = tasks[0].get("status_message") if tasks else "no task in response"
        raise SourceError(f"dataforseo task: {message}")

    places = []
    for result in tasks[0].get("result") or []:
        for item in result.get("items") or []:
            place = parse_item(item)
            if place and place.name:
                places.append(place)

    upstream_micro = round(float(body.get("cost") or 0) * 1_000_000)
    return SearchResult(places=places, upstream_micro=upstream_micro)


class DataForSEO:
    def __init__(self, login: str, password: str, client: httpx.Client | None = None):
        self.auth = (login, password)
        # Tests pass a client with a fake transport, so no real calls are made.
        self.client = client or httpx.Client(timeout=60)

    def search(self, query: str, near: str, limit: int) -> SearchResult:
        try:
            response = self.client.post(LIVE_URL, json=build_task(query, near, limit), auth=self.auth)
            response.raise_for_status()
            body = response.json()
        except (httpx.HTTPError, ValueError) as error:
            raise SourceError(f"dataforseo request failed: {error}") from error
        return parse_response(body)
