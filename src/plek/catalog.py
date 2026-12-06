"""Every endpoint and its price, shared by the website and GET /v1/catalog."""

from dataclasses import asdict, dataclass

from plek.config import Settings


@dataclass
class Endpoint:
    id: str  # what agents call it, e.g. "places.open"
    title: str
    method: str
    path: str
    params: str
    price: str  # human-readable, e.g. "$0.50 / 1K places"
    price_micro: int  # per unit, 0 = free
    unit: str
    returns: str
    cli: str
    mcp_tool: str
    sources: list[str]


@dataclass
class Source:
    name: str
    what: str
    license: str
    url: str


SOURCES = [
    Source("Google Maps via DataForSEO", "Live Maps results: ratings, review counts, categories", "Commercial API", "https://dataforseo.com/apis/serp-api/google-maps-api"),
    Source("Overture Maps", "18M+ US places: names, addresses, phones, websites, many emails", "CDLA Permissive 2.0", "https://overturemaps.org"),
    Source("Business websites", "Emails, phones, social profiles, site tech and site health from each business's own site (robots.txt respected)", "Public web pages", ""),
    Source("NPI Registry", "Healthcare practices: NPI number, legal name, specialty and the authorized official (often the owner)", "US government public data", "https://npiregistry.cms.hhs.gov"),
    Source("Texas TDLR licenses", "Texas HVAC, electrical, salon and appliance licenses: number, holder and expiry", "Texas open data", "https://data.texas.gov/d/7358-krk7"),
    Source("MillionVerifier", "Email verification (coming soon)", "Commercial API", "https://www.millionverifier.com"),
]


def per_1k(micro: int) -> str:
    """2000 micro per unit -> '$2 / 1K'; 500 -> '$0.50 / 1K'."""
    dollars = micro * 1000 / 1_000_000
    amount = f"{dollars:.0f}" if dollars == int(dollars) else f"{dollars:.2f}"
    return f"${amount} / 1K"


def endpoints(s: Settings) -> list[Endpoint]:
    return [
        Endpoint(
            "places.open", "Places from open map data", "GET", "/v1/places", "q, near, limit, source=open",
            per_1k(s.price_per_open_place_micro) + " places", s.price_per_open_place_micro, "place",
            "name, address, phone, website, category, coordinates",
            'plek search "dentist" --near "Phoenix, AZ" --source open', "search_places", ["Overture Maps"],
        ),
        Endpoint(
            "places.google", "Places from live Google Maps", "GET", "/v1/places", "q, near, limit, source=google",
            per_1k(s.price_per_place_micro) + " places", s.price_per_place_micro, "place",
            "everything above plus rating, review count, Google place ID",
            'plek search "dentist" --near "Phoenix, AZ"', "search_places", ["Google Maps via DataForSEO"],
        ),
        Endpoint(
            "leads", "Leads with emails and socials", "GET", "/v1/leads", "q, near, limit, source, verify",
            "+" + per_1k(s.price_per_email_lead_micro) + " leads with an email", s.price_per_email_lead_micro, "lead with email",
            "places plus emails, phones and social links; charged extra only when an email is found",
            'plek leads "roofer" --near "Dallas, TX" --csv leads.csv', "get_leads",
            ["Business websites", "Overture Maps", "Google Maps via DataForSEO"],
        ),
        Endpoint(
            "leads.verify", "Email verification (coming soon)", "GET", "/v1/leads", "verify=true",
            "+" + per_1k(s.price_per_verify_micro) + " emails checked", s.price_per_verify_micro, "verified email",
            "status per best email: valid, catch_all, invalid, unknown",
            'plek leads "roofer" --near "Dallas, TX" --verify  # coming soon', "get_leads", ["MillionVerifier"],
        ),
        Endpoint(
            "jobs.leads", "Big lead pulls in the background", "POST", "/v1/jobs/leads", "same as leads, limit up to 700",
            "same as leads", 0, "job",
            "a job id; worst case reserved up front, unused money refunded",
            'plek leads "med spa" --near "Austin, TX" --limit 500', "start_leads_job", [],
        ),
        Endpoint(
            "balance", "Balance", "GET", "/v1/balance", "",
            "free", 0, "call", "your prepaid balance", "plek balance", "balance", [],
        ),
    ]


def catalog_json(s: Settings) -> dict:
    return {
        "endpoints": [asdict(e) for e in endpoints(s)],
        "sources": [asdict(src) for src in SOURCES],
        "money": "Prices in micro-dollars per unit (1 USD = 1,000,000). Prepaid balance; failed provider calls are free.",
    }
