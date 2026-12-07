"""Every endpoint and its price, shared by the website and GET /v1/catalog."""

from dataclasses import asdict, dataclass, field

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
    """A data connector: where plek gets something, what it adds and what it costs."""

    name: str
    what: str
    license: str
    url: str
    price: str = "free"
    group: str = "Places"  # Places, Contacts, Signals or Triggers
    logos: list[str] = field(default_factory=list)  # files in web/public/logos, in brand color
    icon: str = ""  # a lucide icon name when there's no logo to show
    status: str = "live"  # live or soon


def connectors(s: Settings) -> list[Source]:
    return [
        Source("Google Maps", "Live Maps results with ratings, review counts and categories, through DataForSEO", "Commercial API", "https://dataforseo.com/apis/serp-api/google-maps-api", per_1k(s.price_per_place_micro) + " places", "Places", ["googlemaps"]),
        Source("Overture Maps", "18M+ US places: names, addresses, phones, websites, many emails", "CDLA Permissive 2.0", "https://overturemaps.org", per_1k(s.price_per_open_place_micro) + " places", "Places", icon="map"),
        Source("Business websites", "Emails and phones from each business's own site, robots.txt respected", "Public web pages", "https://useplek.com/bot/", "+" + per_1k(s.price_per_email_lead_micro) + ", only when an email is found", "Contacts", icon="globe"),
        Source("Social profiles", "Facebook, Instagram, YouTube, TikTok, X and LinkedIn links from the business's site", "Public web pages", "", "free with leads", "Contacts", ["facebook", "instagram", "youtube", "tiktok"]),
        Source("NPI Registry", "Healthcare practices: NPI number, legal name, specialty and the authorized official, often the owner", "US government public data", "https://npiregistry.cms.hhs.gov", "free with leads", "Contacts", icon="stethoscope"),
        Source("Texas liquor licenses", "Texas bars, restaurants and stores: TABC license type, owner, issue and expiry dates", "Texas open data", "https://data.texas.gov/d/7hf9-qc9f", "free with leads", "Contacts", icon="wine"),
        Source("Texas TDLR licenses", "Texas HVAC, electrical, salon and appliance licenses: number, holder, expiry", "Texas open data", "https://data.texas.gov/d/7358-krk7", "free with leads", "Contacts", icon="badge-check"),
        Source("Website tech", "What the site runs on: builder, booking tool, ad pixels, chat", "Public web pages", "", "free with leads", "Signals", ["wordpress", "wix", "shopify", "calendly"]),
        Source("Website health", "HTTPS, mobile-ready, last-updated year, contact form, click-to-call", "Public web pages", "", "free with leads", "Signals", icon="gauge"),
        Source("Domain age", "When the website's domain was registered, from RDAP registry records", "Public registry data", "https://about.rdap.org", "free with leads", "Signals", icon="calendar-clock"),
        Source("Federal contracts", "Local businesses that won US government contracts: total won, agencies, latest award", "USAspending.gov public data", "https://www.usaspending.gov", per_1k(s.price_per_open_place_micro), "Triggers", icon="landmark"),
        Source("Health inspections", "Restaurant inspections in Chicago, the Seattle area and New York City: result, grade, violations", "City and county open data", "https://dev.socrata.com", "free with leads", "Triggers", icon="clipboard-check"),
        Source("Hiring signals", "Businesses with a careers page, a now-hiring notice or a job board on their site", "Public web pages", "", "free with leads", "Triggers", icon="briefcase"),
        Source("Email host", "Who runs the business's email: Google Workspace, Microsoft 365, GoDaddy, none and more", "Public DNS", "", "free with leads", "Signals", icon="server"),
        Source("Mail-server check", "Drops emails whose domain can't receive mail, before you're charged", "Public DNS", "", "free", "Signals", icon="mail-check"),
        Source("New businesses", "Businesses that just opened in any Texas city, Los Angeles, San Francisco, Chicago and Seattle, with owner names where published", "City open data", "https://dev.socrata.com", per_1k(s.price_per_open_place_micro) + " businesses", "Triggers", icon="store"),
        Source("Foursquare", "More places and categories", "Apache 2.0 open data", "https://opensource.foursquare.com/os-places/", "", "Places", ["foursquare"], status="soon"),
        Source("Email verification", "Valid, catch-all or invalid for the best email of each lead", "Commercial API", "https://www.millionverifier.com", "+" + per_1k(s.price_per_verify_micro) + " emails", "Contacts", icon="shield-check", status="soon"),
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
            'plek search "dentist" --near "Phoenix, AZ"', "search_places", ["Google Maps"],
        ),
        Endpoint(
            "leads", "Leads with emails and socials", "GET", "/v1/leads", "q, near, limit, source, verify",
            "+" + per_1k(s.price_per_email_lead_micro) + " leads with an email", s.price_per_email_lead_micro, "lead with email",
            "places plus emails, phones and social links; charged extra only when an email is found",
            'plek leads "roofer" --near "Dallas, TX" --csv leads.csv', "get_leads",
            ["Business websites", "Overture Maps", "Google Maps", "Website health", "Domain age", "Hiring signals", "Health inspections", "Email host", "Federal contracts", "NPI Registry", "Texas TDLR licenses", "Texas liquor licenses"],
        ),
        Endpoint(
            "leads.verify", "Email verification (coming soon)", "GET", "/v1/leads", "verify=true",
            "+" + per_1k(s.price_per_verify_micro) + " emails checked", s.price_per_verify_micro, "verified email",
            "status per best email: valid, catch_all, invalid, unknown",
            'plek leads "roofer" --near "Dallas, TX" --verify  # coming soon', "get_leads", ["Email verification"],
        ),
        Endpoint(
            "new_businesses", "Businesses that just opened", "GET", "/v1/new-businesses", "near, q, days, limit",
            per_1k(s.price_per_open_place_micro) + " businesses", s.price_per_open_place_micro, "business",
            "name, owner where published, address, category, start date, opening date in Texas; any Texas city, Los Angeles, San Francisco, Chicago, Seattle",
            'plek new "restaurant" --in "San Francisco" --days 30', "new_businesses", ["New businesses"],
        ),
        Endpoint(
            "contracts", "Local businesses that won federal contracts", "GET", "/v1/contracts", "near, q, days, limit",
            per_1k(s.price_per_open_place_micro) + " businesses", s.price_per_open_place_micro, "business",
            "name, address, total won, number of awards, latest award, agencies, industry, award link; any US city",
            'plek contracts "roofing" --in "Dallas, TX"', "federal_contracts", ["Federal contracts"],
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
        "sources": [asdict(src) for src in connectors(s)],
        "money": "Prices in micro-dollars per unit (1 USD = 1,000,000). Prepaid balance; failed provider calls are free.",
    }
