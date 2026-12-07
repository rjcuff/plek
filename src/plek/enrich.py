"""Finds emails, phones and social profiles on a business website: the homepage plus up to 3 contact pages.

If those have no email, it also tries the usual contact addresses (/contact, /about) directly."""

import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from html.parser import HTMLParser
from urllib.parse import unquote, urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx

from plek.places import phone_digits

USER_AGENT = "plekbot/0.1 (+https://useplek.com/bot/)"
HEADERS = {"User-Agent": USER_AGENT}
TIMEOUT = 10  # seconds per request
MAX_BYTES = 1_000_000  # read at most 1 MB of any page
MAX_EXTRA_PAGES = 3

# Words in a link's path or text that suggest contact details, best first.
CONTACT_WORDS = ["contact", "get-in-touch", "get in touch", "reach", "about", "team", "staff", "impressum", "location"]
# Tried directly when the pages we found have no email. Many sites have these without linking them clearly.
GUESSED_PATHS = ["/contact", "/contact-us", "/about", "/about-us"]

# "info [at] smile [dot] com" or "info(at)smile.com": written out to dodge scrapers. Only the
# bracketed forms count: a plain " at " would turn "find us at smile.com" into an email.
SPELLED_AT = re.compile(r"\s*(?:\[at\]|\(at\)|\{at\})\s*", re.IGNORECASE)
SPELLED_DOT = re.compile(r"\s*(?:\[dot\]|\(dot\)|\{dot\})\s*", re.IGNORECASE)
SPELLED_EMAIL_RE = re.compile(
    r"[a-z0-9._%+-]+\s*(?:\[at\]|\(at\)|\{at\})\s*[a-z0-9-]+(?:(?:\.|\s*(?:\[dot\]|\(dot\)|\{dot\})\s*)[a-z0-9-]+)+",
    re.IGNORECASE,
)
EMAIL_RE = re.compile(
    r"[a-z0-9._%+-]+\s*(?:\[at\]|\(at\)|\{at\}|\sat\s)\s*[a-z0-9-]+(?:\s*(?:\.|\[dot\]|\(dot\)|\{dot\}|\sdot\s)\s*[a-z0-9-]+)+",
    re.IGNORECASE,
)
EMAIL_RE = re.compile(r"[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}", re.IGNORECASE)
# US numbers like (602) 555-0101, 602.555.0101 or +1 602 555 0101. The
# separator before the last 4 digits is required, so order numbers and other
# long digit runs don't look like phones.
PHONE_RE = re.compile(r"(?<!\d)(?:\+?1[\s.-]?)?\(?[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]\d{4}(?!\d)")

# "logo@2x.png" matches the email regex but is an image file name.
ASSET_ENDINGS = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".ico", ".css", ".js")
# Template placeholders and addresses that belong to website platforms, not the business.
JUNK_DOMAINS = {
    "example.com", "example.org", "example.net", "domain.com", "email.com",
    "yourdomain.com", "yoursite.com", "sentry.io", "wixpress.com", "sentry-next.wixpress.com",
    # Website builders and agencies that put their own address on the sites they host.
    "wix.com", "squarespace.com", "godaddy.com", "weebly.com", "sitelock.com", "pbhs.com", "prosites.com",
    "officite.com", "roya.com", "scorpion.co", "hibu.com", "yodle.com", "thryv.com",
}
JUNK_LOCAL_PARTS = {"noreply", "no-reply", "donotreply", "do-not-reply"}

SOCIAL_HOSTS = {
    "facebook.com": "facebook",
    "instagram.com": "instagram",
    "linkedin.com": "linkedin",
    "x.com": "x",
    "twitter.com": "x",
    "youtube.com": "youtube",
    "tiktok.com": "tiktok",
}
# What a homepage runs on, spotted by a telltale address or snippet in its HTML. Agencies use
# these to pick leads: no booking tool, an old site builder, no ad tracking.
TECH_SIGNS = {
    # site builders
    "wordpress": ["/wp-content/", "/wp-includes/"],
    "wix": ["static.wixstatic.com", "wix.com website builder"],
    "squarespace": ["static1.squarespace.com", "squarespace.com"],
    "shopify": ["cdn.shopify.com"],
    "godaddy": ["img1.wsimg.com"],
    "webflow": ["assets.website-files.com", "data-wf-site"],
    "weebly": ["editmysite.com", "weebly.com"],
    "duda": ["multiscreensite.com"],
    # booking and scheduling
    "calendly": ["calendly.com"],
    "acuity": ["acuityscheduling.com"],
    "square_appointments": ["squareup.com/appointments", "app.squareup.com/appointments"],
    "vagaro": ["vagaro.com"],
    "mindbody": ["mindbodyonline.com", "healcode.com"],
    "booksy": ["booksy.com"],
    "zocdoc": ["zocdoc.com"],
    "opentable": ["opentable.com"],
    "housecall_pro": ["housecallpro.com"],
    "jobber": ["getjobber.com"],
    "servicetitan": ["servicetitan.com"],
    # ads, analytics and chat
    "google_analytics": ["googletagmanager.com/gtag", "google-analytics.com"],
    "google_ads": ["googleadservices.com", "gtag('config', 'aw-", 'gtag("config", "aw-'],
    "meta_pixel": ["connect.facebook.net", "fbq("],
    "podium": ["podium.com"],
    "birdeye": ["birdeye.com"],
    "intercom": ["widget.intercom.io"],
    "tawk": ["embed.tawk.to"],
}

# Path parts that mean "share this page" or "a single video", not a profile.
NOT_PROFILE_PARTS = {"sharer", "sharer.php", "share", "share.php", "intent", "dialog", "plugins", "watch", "embed"}


@dataclass
class Contacts:
    website: str
    emails: list[str]  # emails on the business's own domain first
    phones: list[str]
    socials: dict[str, str]  # facebook, instagram, linkedin, x, youtube, tiktok -> profile URL
    pages_fetched: int
    error: str | None = None  # set when the site couldn't be fetched
    tech: list[str] = field(default_factory=list)  # what the homepage runs on, see TECH_SIGNS
    site: dict = field(default_factory=dict)  # website health, see site_health


class PageParser(HTMLParser):
    """Collects links (href + link text), visible text and Cloudflare-hidden emails."""

    def __init__(self):
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self.text: list[str] = []
        self.cf_emails: list[str] = []
        self.data: list[str] = []  # JSON-LD blocks, where many site builders put the business email
        self._skip_depth = 0  # inside <script> or <style>
        self._in_json_ld = False
        self._href: str | None = None  # the <a> we're inside, if any
        self._link_text: list[str] = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ("script", "style", "template"):
            self._skip_depth += 1
            self._in_json_ld = tag == "script" and (attrs.get("type") or "").lower() == "application/ld+json"
        if attrs.get("data-cfemail"):
            self.cf_emails.append(attrs["data-cfemail"])
        if tag == "a" and attrs.get("href"):
            self._href = attrs["href"].strip()
            self._link_text = []

    def handle_endtag(self, tag):
        if tag in ("script", "style", "template") and self._skip_depth:
            self._skip_depth -= 1
            self._in_json_ld = False
        if tag == "a" and self._href is not None:
            self.links.append((self._href, " ".join(self._link_text).strip()))
            self._href = None

    def handle_data(self, data):
        if self._in_json_ld:
            self.data.append(data)
        if self._skip_depth:
            return
        self.text.append(data)
        if self._href is not None:
            self._link_text.append(data.strip())


def parse_page(html: str) -> PageParser:
    parser = PageParser()
    parser.feed(html)
    parser.close()
    return parser


def normalize_url(url: str) -> str:
    url = url.strip()
    if "://" not in url:
        url = "https://" + url
    return url


def bare_host(url: str) -> str:
    """'https://www.Smile.com/x' -> 'smile.com'."""
    host = (urlparse(url).hostname or "").lower()
    return host.removeprefix("www.")


def decode_cfemail(hex_string: str) -> str | None:
    """Cloudflare hides emails as hex. The first byte is the XOR key for the rest."""
    try:
        data = bytes.fromhex(hex_string)
        key = data[0]
        return bytes(b ^ key for b in data[1:]).decode("utf-8")
    except (ValueError, IndexError, UnicodeDecodeError):
        return None


def is_junk_email(email: str) -> bool:
    local, _, domain = email.partition("@")
    if email.endswith(ASSET_ENDINGS):
        return True
    if local in JUNK_LOCAL_PARTS:
        return True
    # Matches the domain itself and any subdomain of it (o123.sentry.io).
    return any(domain == junk or domain.endswith("." + junk) for junk in JUNK_DOMAINS)


def on_own_domain(email: str, site_host: str) -> bool:
    domain = email.partition("@")[2].removeprefix("www.")
    return domain == site_host or domain.endswith("." + site_host) or site_host.endswith("." + domain)


def social_key(url: str) -> str | None:
    """Which network a profile link belongs to, or None if it isn't a profile link."""
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    for prefix in ("www.", "m.", "mobile."):
        host = host.removeprefix(prefix)
    key = SOCIAL_HOSTS.get(host)
    parts = [p.lower() for p in parsed.path.split("/") if p]
    if not key or not parts:
        return None  # not a social site, or just its homepage
    if any(part in NOT_PROFILE_PARTS for part in parts):
        return None
    if key == "linkedin" and parts[0] not in ("company", "in"):
        return None
    return key


# "© 2019", "&copy; 2015-2021" or "Copyright 2018": the last year is when the site was last touched.
COPYRIGHT_RE = re.compile(r"(?:©|\(c\)|copyright)\s*(?:\d{4}\s*[-–—]\s*)?((?:19|20)\d{2})", re.IGNORECASE)
VIEWPORT_RE = re.compile(r"<meta[^>]+name\s*=\s*[\"']?viewport", re.IGNORECASE)
# A careers link: "/careers", "Join our team", "Employment", "Job openings".
# Not "jobs" or "work with us" alone: roofers show "recent jobs", agencies mean "hire us".
CAREERS_LINK_RE = re.compile(r"careers?|employment|join[- ]our[- ]team|we.?re[- ]hiring|now[- ]hiring|job[- ]openings|open[- ]positions", re.IGNORECASE)
HIRING_TEXT_RE = re.compile(r"\b(?:now hiring|we['’]?re hiring|we are hiring|join our team)\b", re.IGNORECASE)
JOB_BOARDS = ("indeed.com", "workable.com", "greenhouse.io", "lever.co", "bamboohr.com", "jazzhr.com", "applytojob.com",
              "breezy.hr", "paylocity.com/recruiting", "recruiting.paylocity.com", "ziprecruiter.com", "hiringthing.com",
              "workforcenow.adp.com", "gusto.com/jobs", "jobs.gusto.com", "apploi.com", "recruitee.com")
FORM_FIELD_RE = re.compile(r"<textarea|<input[^>]+type\s*=\s*[\"']?email", re.IGNORECASE)


def site_health(final_url: str, homepage_html: str, homepage: "PageParser", all_html: list[str]) -> dict:
    """What a web or marketing agency would pitch on, from pages we fetch anyway. Free.

    https: the site ends up on https. mobile_ready: the homepage sets a viewport, so it fits phones.
    copyright_year: the latest year in a copyright line (None if there's none, or a script writes it).
    contact_form: a page has a message box or an email field. click_to_call: the homepage links a tel: number.
    hiring: a careers or jobs link, a "now hiring" line or a job board on the pages we read. A business that's
    hiring is growing.
    """
    lowered = [page.lower() for page in all_html]
    years = [int(y) for y in COPYRIGHT_RE.findall(" ".join(homepage.text))]
    return {
        "https": final_url.startswith("https://"),
        "mobile_ready": bool(VIEWPORT_RE.search(homepage_html)),
        "copyright_year": max(years) if years else None,
        "contact_form": any(FORM_FIELD_RE.search(html) for html in all_html),
        "click_to_call": any(href.lower().startswith("tel:") for href, _ in homepage.links),
        "hiring": (
            any(CAREERS_LINK_RE.search(f"{href} {text}") for href, text in homepage.links if not href.lower().startswith(("mailto:", "tel:")))
            or bool(HIRING_TEXT_RE.search(" ".join(homepage.text)))
            or any(board in page for page in lowered for board in JOB_BOARDS)
        ),
    }


def detect_tech(html: str) -> list[str]:
    """The TECH_SIGNS names found in a page's HTML, in TECH_SIGNS order."""
    lowered = html.lower()
    return [name for name, signs in TECH_SIGNS.items() if any(sign in lowered for sign in signs)]


def find_emails(page: PageParser) -> list[str]:
    found = []
    for href, _ in page.links:
        if href.lower().startswith("mailto:"):
            # mailto:a@b.com?subject=Hi can also list several addresses with commas.
            addresses = unquote(href[len("mailto:"):]).split("?")[0]
            found.extend(a.strip() for a in addresses.split(","))
        elif "/cdn-cgi/l/email-protection#" in href:
            found.append(decode_cfemail(href.split("#", 1)[1]) or "")
    found.extend(decode_cfemail(h) or "" for h in page.cf_emails)
    text = " ".join(page.text)
    found.extend(EMAIL_RE.findall(text))
    found.extend(EMAIL_RE.findall(" ".join(page.data)))
    for spelled in SPELLED_EMAIL_RE.findall(text):
        found.append(SPELLED_DOT.sub(".", SPELLED_AT.sub("@", spelled, count=1)))
    return [e.lower() for e in found if EMAIL_RE.fullmatch(e)]


def find_phones(page: PageParser) -> list[str]:
    found = []
    for href, _ in page.links:
        if href.lower().startswith("tel:"):
            found.append(unquote(href[len("tel:"):]).strip())
    found.extend(m.strip() for m in PHONE_RE.findall(" ".join(page.text)))
    return found


def contact_links(page: PageParser, page_url: str) -> list[str]:
    """Same-site links that look like contact pages, best first, at most MAX_EXTRA_PAGES."""
    site = bare_host(page_url)
    ranked = []
    for position, (href, text) in enumerate(page.links):
        url = urljoin(page_url, href).split("#")[0]
        if urlparse(url).scheme not in ("http", "https") or bare_host(url) != site:
            continue
        haystack = (urlparse(url).path + " " + text).lower()
        for rank, word in enumerate(CONTACT_WORDS):
            if word in haystack:
                ranked.append((rank, position, url))
                break

    homepage = page_url.split("#")[0].rstrip("/")
    urls: list[str] = []
    for _, _, url in sorted(ranked):
        if url not in urls and url.rstrip("/") != homepage:
            urls.append(url)
    return urls[:MAX_EXTRA_PAGES]


def fetch_html(client: httpx.Client, url: str) -> tuple[str, str] | None:
    """(final url, html) or None if the page isn't HTML. Raises httpx errors."""
    with client.stream("GET", url, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True) as response:
        response.raise_for_status()
        if "html" not in response.headers.get("content-type", "").lower():
            return None
        body = b""
        for chunk in response.iter_bytes():
            body += chunk
            if len(body) >= MAX_BYTES:
                break
        try:
            html = body[:MAX_BYTES].decode(response.encoding or "utf-8", errors="replace")
        except LookupError:  # the server named a charset Python doesn't know
            html = body[:MAX_BYTES].decode("utf-8", errors="replace")
        return str(response.url), html


def load_robots(client: httpx.Client, url: str) -> RobotFileParser | None:
    """The site's robots.txt rules, or None (meaning "all allowed") if it can't be read."""
    parsed = urlparse(url)
    try:
        response = client.get(
            f"{parsed.scheme}://{parsed.netloc}/robots.txt",
            headers=HEADERS, timeout=TIMEOUT, follow_redirects=True,
        )
    except httpx.HTTPError:
        return None
    if response.status_code != 200:
        return None
    robots = RobotFileParser()
    robots.parse(response.text[:MAX_BYTES].splitlines())
    return robots


def allowed(robots: RobotFileParser | None, url: str) -> bool:
    return robots is None or robots.can_fetch(USER_AGENT, url)


def homepage_candidates(url: str) -> list[str]:
    """The site as given, then with or without www, then over http: some small sites only answer one way."""
    parsed = urlparse(url)
    host = parsed.netloc
    other_host = host.removeprefix("www.") if host.startswith("www.") else "www." + host
    candidates = [url, parsed._replace(netloc=other_host).geturl()]
    if parsed.scheme == "https":
        candidates.append(parsed._replace(scheme="http").geturl())
    return candidates


def fetch_homepage(client: httpx.Client, url: str) -> tuple[str, str] | None:
    """Like fetch_html, but tries the other spellings of the address before giving up."""
    error: Exception | None = None
    for candidate in homepage_candidates(url):
        try:
            return fetch_html(client, candidate)
        except httpx.HTTPStatusError as status_error:
            raise status_error  # the server answered: another spelling won't change its mind
        except (httpx.HTTPError, httpx.InvalidURL) as other:
            error = error or other
    assert error is not None
    raise error


def enrich_website(url: str, client: httpx.Client) -> Contacts:
    url = normalize_url(url)
    result = Contacts(website=url, emails=[], phones=[], socials={}, pages_fetched=0)

    robots = load_robots(client, url)
    if not allowed(robots, url):
        result.error = "blocked by robots.txt"
        return result
    try:
        homepage = fetch_homepage(client, url)
    except (httpx.HTTPError, httpx.InvalidURL) as error:
        result.error = f"could not fetch homepage: {error}"
        return result
    if homepage is None:
        result.error = "homepage is not HTML"
        return result

    final_url, html = homepage
    result.tech = detect_tech(html)
    first = parse_page(html)
    pages = [(final_url, first)]
    raw_pages = [html]
    tried = {final_url.rstrip("/")}

    def visit(links: list[str]) -> None:
        for link in links:
            if link.rstrip("/") in tried or not allowed(robots, link):
                continue
            tried.add(link.rstrip("/"))
            try:
                fetched = fetch_html(client, link)
            except (httpx.HTTPError, httpx.InvalidURL):
                continue  # a broken secondary page shouldn't lose what we already found
            if fetched:
                pages.append((fetched[0], parse_page(fetched[1])))
                raw_pages.append(fetched[1])

    visit(contact_links(first, final_url))
    if not any(find_emails(page) for _, page in pages):
        visit([urljoin(final_url, path) for path in GUESSED_PATHS][:MAX_EXTRA_PAGES])

    emails: list[str] = []
    phones: list[str] = []
    seen_phone_digits: set[str] = set()
    for page_url, page in pages:
        for email in find_emails(page):
            if email not in emails and not is_junk_email(email):
                emails.append(email)
        for phone in find_phones(page):
            digits = phone_digits(phone)
            if len(digits) == 10 and digits not in seen_phone_digits:
                seen_phone_digits.add(digits)
                phones.append(phone)
        for href, _ in page.links:
            link = urljoin(page_url, href)
            key = social_key(link)
            if key and key not in result.socials:
                result.socials[key] = link

    # sorted() is stable, so within each group the original order is kept.
    site_host = bare_host(final_url)
    result.emails = sorted(emails, key=lambda e: not on_own_domain(e, site_host))
    result.phones = phones
    result.pages_fetched = len(pages)
    result.site = site_health(final_url, html, first, raw_pages)
    return result


def enrich_many(urls: list[str], client: httpx.Client, max_workers: int = 8) -> dict[str, Contacts]:
    """Enrich several sites at once. Most of the time is spent waiting on the network."""
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        results = pool.map(lambda u: enrich_website(u, client), urls)
        return dict(zip(urls, results))
