"""What plek does, shared by REST and MCP: check the worst-case cost first, then charge only for results."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Callable, Protocol

from sqlmodel import Session, select

from plek import billing
from plek.config import Settings
from plek.enrich import social_key
from plek.limits import FREE_MAX_LIMIT, REQUESTS_PER_MINUTE, RateLimiter
from plek.models import Account, CallRecord, Payment
from plek.places import Place, dedupe
from plek.sources.dataforseo import SearchResult, SourceError

MAX_LIMIT = 700
SOURCES = ("google", "open")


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


class MailCheck(Protocol):
    def dead_domains(self, domains: set[str]) -> set[str]: ...


class NewBusinessSource(Protocol):
    def search(self, query: str, near: str, days: int, limit: int) -> list[dict]: ...


class DomainAgeLookup(Protocol):
    def registered(self, host_or_url: str) -> str | None: ...


def add_domain_ages(lookup: DomainAgeLookup, rows: list[dict]) -> None:
    """site["domain_registered"] on each lead with a website: "2020-02-05", or None if unknown. Free."""
    with_site = [row for row in rows if row.get("website")]
    with ThreadPoolExecutor(max_workers=8) as pool:
        dates = list(pool.map(lambda row: lookup.registered(row["website"]), with_site))
    for row, date in zip(with_site, dates):
        row.setdefault("site", {})["domain_registered"] = date


class MailHostLookup(Protocol):
    def add_to(self, rows: list[dict]) -> None: ...


class Registry(Protocol):
    def add_to(self, rows: list[dict], query: str) -> None: ...


@dataclass
class Plek:
    """Everything a request needs: settings and the data providers."""

    settings: Settings
    places_source: PlacesSource  # "google"
    enricher: Enricher
    verifier: Verifier
    open_source: PlacesSource | None = None  # "open"; None until the data is downloaded
    google_ready: bool = True  # False until DataForSEO is set up; then "open" is the default
    mail_check: MailCheck | None = None  # drops emails whose domain takes no mail (see plek.mailcheck)
    npi: Registry | None = None  # adds the practice and its owner to healthcare leads (see plek.sources.npi)
    inspections: Registry | None = None  # adds the latest health inspection to food leads (see plek.sources.inspections)
    liquor: Registry | None = None  # adds the liquor license to Texas bar and restaurant leads (see plek.sources.tabc)
    licenses: Registry | None = None  # adds the state license to Texas trade leads (see plek.sources.tdlr)
    mail_hosts: "MailHostLookup | None" = None  # who runs each business's email (see plek.mailhost)
    domain_ages: DomainAgeLookup | None = None  # when each website's domain was registered (see plek.rdap)
    new_business_source: NewBusinessSource | None = None  # businesses that just opened (see plek.sources.new_businesses)
    contract_source: NewBusinessSource | None = None  # federal contract winners (see plek.sources.contracts)
    rate_limiter: RateLimiter = field(default_factory=lambda: RateLimiter(REQUESTS_PER_MINUTE, 60))

    def pick_source(self, source: str | None) -> str:
        """The source to use: the one asked for, or Google when it's set up, else open data."""
        if not source:
            return "google" if self.google_ready else "open"
        if source == "google" and not self.google_ready:
            raise PlekError(503, "source_unavailable", hint="Google Maps isn't connected yet. Use source=open.")
        return source

    def guard(self, db: Session, account: Account, limit: int) -> None:
        """Per-account rate limit, and a smaller pull size until the account has paid once."""
        if not self.rate_limiter.hit(account.id):
            raise PlekError(429, "rate_limited", hint=f"Up to {REQUESTS_PER_MINUTE} requests a minute. Wait a moment and retry.")
        if limit > FREE_MAX_LIMIT and db.exec(select(Payment.id).where(Payment.account_id == account.id)).first() is None:
            raise PlekError(
                403,
                "free_tier_limit",
                hint=f"Free credit covers up to {FREE_MAX_LIMIT} results per call. Add credit to pull more: plek topup 10",
            )

    # --- free -------------------------------------------------------------

    def balance(self, account: Account) -> dict:
        return {"balance_micro": account.balance_micro, "balance_usd": account.balance_micro / 1_000_000}

    # --- paid -------------------------------------------------------------

    def places(self, db: Session, account: Account, q: str, near: str, limit: int, source: str | None = None) -> dict:
        """Businesses matching `q` near `near`. Charged per place returned."""
        source = self.pick_source(source)
        check_input(q, near, limit, source)
        self.guard(db, account, limit)
        price = self.place_price(source)
        self.require_balance(account, limit * price)

        found, upstream = self.search(db, account, "/v1/places", source, q, near, limit)
        cost = len(found) * price
        billing.charge(db, account, cost)
        log(db, account, "/v1/places", source, q, near, len(found), cost, upstream, 200)
        return self.response(q, near, source, [p.to_dict() for p in found], cost, account)

    def new_businesses(self, db: Session, account: Account, q: str, near: str, days: int, limit: int) -> dict:
        """Businesses in a covered city that started in the last `days` days. Charged like open-data places."""
        from plek.sources.new_businesses import COVERED, find_city

        if find_city(near) is None:
            raise PlekError(422, "city_not_covered", hint=f"New businesses are available for {COVERED}.")
        return self.public_list(db, account, "/v1/new-businesses", "city_open_data", self.new_business_source, q, near, days, limit)

    def contracts(self, db: Session, account: Account, q: str, near: str, days: int, limit: int) -> dict:
        """Businesses in a US city that won federal contracts in the last `days` days. Charged like open-data places."""
        from plek.sources.contracts import parse_place

        if parse_place(near) is None:
            raise PlekError(422, "invalid_place", hint="Give a US city and state, like 'Dallas, TX', or just a state.")
        return self.public_list(db, account, "/v1/contracts", "usaspending", self.contract_source, q, near, days, limit)

    def public_list(self, db: Session, account: Account, endpoint: str, source_name: str, source, q: str, near: str, days: int, limit: int) -> dict:
        """A list from public data (new businesses, contracts): $0.0005 per business, failures free."""
        if source is None:
            raise PlekError(503, "source_unavailable", hint="This data isn't set up on this server.")
        if len(q) > 200 or not 1 <= days <= 365 or not 1 <= limit <= MAX_LIMIT:
            raise PlekError(422, "invalid_input", hint=f"q up to 200 characters, days 1-365, limit 1-{MAX_LIMIT}")
        self.guard(db, account, limit)
        price = self.settings.price_per_open_place_micro
        self.require_balance(account, limit * price)
        try:
            rows = source.search(q, near, days, limit)[:limit]
        except SourceError as error:
            log(db, account, endpoint, source_name, q, near, 0, 0, 0, 502)
            raise PlekError(502, "upstream_failed", detail=str(error)) from error
        cost = len(rows) * price
        billing.charge(db, account, cost)
        log(db, account, endpoint, source_name, q, near, len(rows), cost, 0, 200)
        return {"query": q, "near": near, "days": days, "count": len(rows), "cost_micro": cost, "balance_micro": account.balance_micro, "businesses": rows}

    def leads_max_cost(self, limit: int, verify: bool, source: str) -> int:
        """The most a leads call can cost: every place has an email and gets verified."""
        s = self.settings
        per_place = self.place_price(source) + s.price_per_email_lead_micro + (s.price_per_verify_micro if verify else 0)
        return limit * per_place

    def leads(self, db: Session, account: Account, q: str, near: str, limit: int, verify: bool = False, source: str | None = None, prepaid: bool = False) -> dict:
        """Places plus emails, phones and social links."""
        source = self.pick_source(source)
        check_input(q, near, limit, source)
        s = self.settings
        if not prepaid:
            self.guard(db, account, limit)
            self.require_balance(account, self.leads_max_cost(limit, verify, source))

        found, upstream = self.search(db, account, "/v1/leads", source, q, near, limit)

        websites = [p.website for p in found if p.website]
        contacts = self.enricher(websites) if websites else {}

        rows = [lead_row(place, contacts.get(place.website) if place.website else None) for place in found]
        if self.mail_check:
            # Before charging: an email on a domain that can't receive mail isn't worth anything.
            dead = self.mail_check.dead_domains({e.split("@")[-1] for row in rows for e in row["emails"]})
            for row in rows:
                row["emails"] = [e for e in row["emails"] if e.split("@")[-1].lower() not in dead]
        if self.domain_ages:
            add_domain_ages(self.domain_ages, rows)
        if self.mail_hosts:
            self.mail_hosts.add_to(rows)
        if self.npi:
            self.npi.add_to(rows, q)
        if self.licenses:
            self.licenses.add_to(rows, q)
        if self.liquor:
            self.liquor.add_to(rows, q)
        if self.inspections:
            self.inspections.add_to(rows, q)

        cost = 0
        for row in rows:
            cost += self.place_price(source)
            if row["emails"]:
                cost += s.price_per_email_lead_micro
                if verify:
                    status, verify_upstream = self.verifier.verify(row["emails"][0])
                    row["verified_emails"] = [{"email": row["emails"][0], "status": status}]
                    # The verifier spends nothing when the check didn't run (no key, no credits,
                    # an outage). Then the user isn't charged either.
                    if verify_upstream:
                        cost += s.price_per_verify_micro
                        upstream += verify_upstream

        if not prepaid:
            billing.charge(db, account, cost)
        log(db, account, "/v1/leads", source, q, near, len(rows), cost, upstream, 200)
        result = self.response(q, near, source, rows, cost, account)
        result["with_email"] = sum(1 for r in rows if r["emails"])
        return result

    # --- helpers ----------------------------------------------------------

    def place_price(self, source: str) -> int:
        s = self.settings
        return s.price_per_open_place_micro if source == "open" else s.price_per_place_micro

    def require_balance(self, account: Account, max_cost: int) -> None:
        if account.balance_micro < max_cost:
            raise PlekError(
                402,
                "insufficient_balance",
                balance_micro=account.balance_micro,
                needed_micro=max_cost,
                topup_url=f"{self.settings.public_url}/topup",
            )

    def search(self, db: Session, account: Account, endpoint: str, source: str, q: str, near: str, limit: int) -> tuple[list[Place], int]:
        provider = self.open_source if source == "open" else self.places_source
        if provider is None:
            raise PlekError(503, "source_unavailable", hint=f"the '{source}' source isn't set up on this server")
        try:
            result = provider.search(q, near, limit)
        except SourceError as error:
            # Provider failed (or couldn't find the place): log it, charge nothing.
            log(db, account, endpoint, source, q, near, 0, 0, 0, 502)
            raise PlekError(502, "upstream_failed", detail=str(error)) from error
        return dedupe(result.places)[:limit], result.upstream_micro

    def response(self, q: str, near: str, source: str, rows: list[dict], cost: int, account: Account) -> dict:
        return {
            "query": q,
            "near": near,
            "source": source,
            "count": len(rows),
            "cost_micro": cost,
            "balance_micro": account.balance_micro,
            "places": rows,
        }


def lead_row(place: Place, contacts) -> dict:
    """One lead: the place plus every email, phone and social link we know, what its website runs on and how healthy it is."""
    row = place.to_dict()
    crawled_emails = list(contacts.emails) if contacts else []
    row["emails"] = list(dict.fromkeys(crawled_emails + place.emails))
    row["phones"] = list(contacts.phones) if contacts else []
    socials = dict(contacts.socials) if contacts else {}
    for link in place.social_links:
        key = social_key(link)
        if key and key not in socials:
            socials[key] = link
    row["socials"] = socials
    row["tech"] = list(getattr(contacts, "tech", []) or [])
    row["site"] = dict(getattr(contacts, "site", {}) or {})
    return row


def check_input(q: str, near: str, limit: int, source: str = "google") -> None:
    """Same rules for REST and MCP (FastAPI also checks REST input itself)."""
    if not q.strip() or not near.strip() or len(q) > 200 or len(near) > 200:
        raise PlekError(422, "invalid_input", hint="q and near must be 1-200 characters")
    if not 1 <= limit <= MAX_LIMIT:
        raise PlekError(422, "invalid_input", hint=f"limit must be 1-{MAX_LIMIT}")
    if source not in SOURCES:
        raise PlekError(422, "invalid_input", hint=f"source must be one of {', '.join(SOURCES)}")


def log(db: Session, account: Account, endpoint: str, source: str, q: str, near: str, results: int, charged: int, upstream: int, status: int) -> None:
    db.add(
        CallRecord(
            account_id=account.id,
            endpoint=endpoint,
            query=f"{q} | {near}",
            source={"google": "dataforseo", "open": "overture"}.get(source, source),
            results=results,
            charged_micro=charged,
            upstream_micro=upstream,
            status=status,
        )
    )
    db.commit()
