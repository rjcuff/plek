"""What plek actually does, independent of how it's called.

The REST API (api.py) and the MCP server (mcp_server.py) both call these
functions, so a search costs and behaves the same whichever way an agent
comes in.

Money rule for every paid function: check the customer can afford the most
this call could cost *before* we spend anything upstream, then charge only
for what we actually return.
"""

from dataclasses import dataclass
from typing import Callable, Protocol

from sqlmodel import Session

from plek import billing
from plek.config import Settings
from plek.models import Account, CallRecord
from plek.places import Place, dedupe
from plek.sources.dataforseo import SearchResult, SourceError

MAX_LIMIT = 700


class PlekError(Exception):
    """An error with an HTTP status and a JSON body agents can act on."""

    def __init__(self, status: int, error: str, **details):
        super().__init__(error)
        self.status = status
        self.body = {"error": error, **details}


class PlacesSource(Protocol):
    def search(self, query: str, near: str, limit: int) -> SearchResult: ...


class Verifier(Protocol):
    def verify(self, email: str) -> tuple[str, int]: ...


# Takes website URLs, returns {url: Contacts} (see plek.enrich).
Enricher = Callable[[list[str]], dict]


@dataclass
class Plek:
    """Everything a request needs: settings and the data providers."""

    settings: Settings
    places_source: PlacesSource
    enricher: Enricher
    verifier: Verifier

    # --- free -------------------------------------------------------------

    def balance(self, account: Account) -> dict:
        return {"balance_micro": account.balance_micro, "balance_usd": account.balance_micro / 1_000_000}

    # --- paid -------------------------------------------------------------

    def places(self, db: Session, account: Account, q: str, near: str, limit: int) -> dict:
        """Businesses matching `q` near `near`. Charged per place returned."""
        check_input(q, near, limit)
        price = self.settings.price_per_place_micro
        self.require_balance(account, limit * price)

        found, upstream = self.search(db, account, "/v1/places", q, near, limit)
        cost = len(found) * price
        billing.charge(db, account, cost)
        log(db, account, "/v1/places", q, near, len(found), cost, upstream, 200)
        return self.response(q, near, found, cost, account)

    def leads(self, db: Session, account: Account, q: str, near: str, limit: int, verify: bool = False) -> dict:
        """Places plus emails, phones and social links from each website.

        Charged per place, plus extra for each place where we found an
        email, plus extra per email verified (we verify the best email only).
        """
        check_input(q, near, limit)
        s = self.settings
        per_place_max = s.price_per_place_micro + s.price_per_email_lead_micro + (s.price_per_verify_micro if verify else 0)
        self.require_balance(account, limit * per_place_max)

        found, upstream = self.search(db, account, "/v1/leads", q, near, limit)

        websites = [p.website for p in found if p.website]
        contacts = self.enricher(websites) if websites else {}

        rows, cost = [], 0
        for place in found:
            row = place.to_dict()
            c = contacts.get(place.website) if place.website else None
            row["emails"] = list(c.emails) if c else []
            row["phones"] = list(c.phones) if c else []
            row["socials"] = dict(c.socials) if c else {}
            cost += s.price_per_place_micro
            if row["emails"]:
                cost += s.price_per_email_lead_micro
                if verify:
                    status, verify_upstream = self.verifier.verify(row["emails"][0])
                    row["verified_emails"] = [{"email": row["emails"][0], "status": status}]
                    cost += s.price_per_verify_micro
                    upstream += verify_upstream
            rows.append(row)

        billing.charge(db, account, cost)
        log(db, account, "/v1/leads", q, near, len(rows), cost, upstream, 200)
        result = self.response(q, near, [], cost, account)
        result["places"] = rows
        result["count"] = len(rows)
        result["with_email"] = sum(1 for r in rows if r["emails"])
        return result

    # --- helpers ----------------------------------------------------------

    def require_balance(self, account: Account, max_cost: int) -> None:
        if account.balance_micro < max_cost:
            raise PlekError(
                402,
                "insufficient_balance",
                balance_micro=account.balance_micro,
                needed_micro=max_cost,
                topup_url=f"{self.settings.public_url}/topup",
            )

    def search(self, db: Session, account: Account, endpoint: str, q: str, near: str, limit: int) -> tuple[list[Place], int]:
        try:
            result = self.places_source.search(q, near, limit)
        except SourceError as error:
            # Provider failed: log it, charge nothing.
            log(db, account, endpoint, q, near, 0, 0, 0, 502)
            raise PlekError(502, "upstream_failed", detail=str(error)) from error
        return dedupe(result.places)[:limit], result.upstream_micro

    def response(self, q: str, near: str, found: list[Place], cost: int, account: Account) -> dict:
        return {
            "query": q,
            "near": near,
            "count": len(found),
            "cost_micro": cost,
            "balance_micro": account.balance_micro,
            "places": [p.to_dict() for p in found],
        }


def check_input(q: str, near: str, limit: int) -> None:
    """Same rules for REST and MCP (FastAPI also checks REST input itself)."""
    if not q.strip() or not near.strip() or len(q) > 200 or len(near) > 200:
        raise PlekError(422, "invalid_input", hint="q and near must be 1-200 characters")
    if not 1 <= limit <= MAX_LIMIT:
        raise PlekError(422, "invalid_input", hint=f"limit must be 1-{MAX_LIMIT}")


def log(db: Session, account: Account, endpoint: str, q: str, near: str, results: int, charged: int, upstream: int, status: int) -> None:
    db.add(
        CallRecord(
            account_id=account.id,
            endpoint=endpoint,
            query=f"{q} | {near}",
            source="dataforseo",
            results=results,
            charged_micro=charged,
            upstream_micro=upstream,
            status=status,
        )
    )
    db.commit()
