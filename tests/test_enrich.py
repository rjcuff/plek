import httpx

from plek.enrich import USER_AGENT, decode_cfemail, enrich_many, enrich_website, is_junk_email, social_key


def cf_encode(email: str, key: int = 0x42) -> str:
    """Hide an email the way Cloudflare does: a key byte, then each byte XORed with it."""
    return f"{key:02x}" + "".join(f"{ord(c) ^ key:02x}" for c in email)


def fake_site(pages: dict[str, str | tuple[str, str]], requested: list[str] | None = None) -> httpx.Client:
    """A client whose requests are answered from `pages` ({url: html} or {url: (content_type, body)}).

    Unknown URLs (including robots.txt unless given) get a 404.
    """

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["User-Agent"] == USER_AGENT
        url = str(request.url)
        if requested is not None:
            requested.append(url)
        page = pages.get(url)
        if page is None:
            return httpx.Response(404)
        content_type, body = page if isinstance(page, tuple) else ("text/html; charset=utf-8", page)
        return httpx.Response(200, headers={"content-type": content_type}, text=body)

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_finds_mailto_text_and_cloudflare_emails():
    html = f"""
    <a href="mailto:Hello@SmileDental.com?subject=Appointment">Email us</a>
    <p>Billing: billing@smiledental.com</p>
    <a href="/cdn-cgi/l/email-protection#{cf_encode('office@smiledental.com')}">[email protected]</a>
    <span class="__cf_email__" data-cfemail="{cf_encode('dr.lee@smiledental.com')}">[email protected]</span>
    """
    client = fake_site({"https://smiledental.com": html})

    result = enrich_website("smiledental.com", client)

    assert result.error is None
    assert result.website == "https://smiledental.com"
    assert result.pages_fetched == 1
    assert result.emails == [
        "hello@smiledental.com",
        "office@smiledental.com",
        "dr.lee@smiledental.com",
        "billing@smiledental.com",
    ]


def test_decode_cfemail_handles_garbage():
    assert decode_cfemail(cf_encode("a@b.co")) == "a@b.co"
    assert decode_cfemail("zz") is None
    assert decode_cfemail("") is None


def test_junk_emails_are_dropped():
    assert is_junk_email("logo@2x.png")
    assert is_junk_email("you@example.com")
    assert is_junk_email("name@domain.com")
    assert is_junk_email("abc123@sentry.io")
    assert is_junk_email("abc@sentry-next.wixpress.com")
    assert is_junk_email("noreply@smiledental.com")
    assert is_junk_email("no-reply@smiledental.com")
    assert not is_junk_email("hello@smiledental.com")

    html = """
    <p>hello@smiledental.com  you@example.com  icon@2x.png  noreply@smiledental.com</p>
    <script>var dsn = "abc@o123.ingest.sentry.io";</script>
    <p>abc@sentry-next.wixpress.com</p>
    """
    result = enrich_website("https://smiledental.com", fake_site({"https://smiledental.com": html}))
    assert result.emails == ["hello@smiledental.com"]


def test_own_domain_emails_come_first():
    html = """
    <p>smiledental@gmail.com</p>
    <p>marketing@agency.com</p>
    <p>front@smiledental.com</p>
    <p>dr@mail.smiledental.com</p>
    """
    client = fake_site({"https://www.smiledental.com": html})

    result = enrich_website("https://www.smiledental.com", client)

    # Own-domain first (www. ignored, subdomains count), otherwise original order.
    assert result.emails == [
        "front@smiledental.com",
        "dr@mail.smiledental.com",
        "smiledental@gmail.com",
        "marketing@agency.com",
    ]


def test_follows_contact_pages_in_priority_order_capped_at_three():
    home = """
    <a href="/blog">Blog</a>
    <a href="/our-locations">Find us</a>
    <a href="/meet-the-team">Our team</a>
    <a href="/about">About</a>
    <a href="https://othersite.com/contact">Partner contact</a>
    <a href="/contact-us#form">Get in touch</a>
    <a href="/staff">Staff</a>
    """
    pages = {
        "https://smile.com": home,
        "https://smile.com/contact-us": "<p>front@smile.com</p>",
        "https://smile.com/about": "<p>(602) 555-0101</p>",
        "https://smile.com/meet-the-team": "<p>dr.lee@smile.com</p>",
        "https://smile.com/staff": "<p>staff@smile.com</p>",
        "https://smile.com/our-locations": "<p>loc@smile.com</p>",
    }
    requested: list[str] = []

    result = enrich_website("smile.com", fake_site(pages, requested))

    pages_requested = [u for u in requested if not u.endswith("/robots.txt")]
    assert pages_requested == [
        "https://smile.com",
        "https://smile.com/contact-us",
        "https://smile.com/about",
        "https://smile.com/meet-the-team",
    ]
    assert result.pages_fetched == 4
    assert result.emails == ["front@smile.com", "dr.lee@smile.com"]
    assert result.phones == ["(602) 555-0101"]


def test_robots_txt_disallow_is_respected():
    pages = {
        "https://smile.com/robots.txt": ("text/plain", "User-agent: plekbot\nDisallow: /contact\n"),
        "https://smile.com": '<a href="/contact">Contact</a><a href="/about">About</a>',
        "https://smile.com/contact": "<p>secret@smile.com</p>",
        "https://smile.com/about": "<p>about@smile.com</p>",
    }
    requested: list[str] = []

    result = enrich_website("smile.com", fake_site(pages, requested))

    assert "https://smile.com/contact" not in requested
    assert result.emails == ["about@smile.com"]


def test_robots_txt_blocking_everything_returns_error():
    pages = {
        "https://smile.com/robots.txt": ("text/plain", "User-agent: *\nDisallow: /\n"),
        "https://smile.com": "<p>hi@smile.com</p>",
    }
    requested: list[str] = []

    result = enrich_website("smile.com", fake_site(pages, requested))

    assert result.error == "blocked by robots.txt"
    assert requested == ["https://smile.com/robots.txt"]


def test_social_links_twitter_maps_to_x_and_share_links_are_ignored():
    html = """
    <a href="https://www.facebook.com/sharer/sharer.php?u=https://smile.com">Share</a>
    <a href="https://twitter.com/intent/tweet?text=hi">Tweet</a>
    <a href="https://www.linkedin.com/shareArticle?url=x">Share</a>
    <a href="https://www.facebook.com/SmileDentalPHX">Facebook</a>
    <a href="https://twitter.com/smiledental">Twitter</a>
    <a href="https://x.com/someone_else">X</a>
    <a href="https://www.instagram.com/smiledental/">Instagram</a>
    <a href="https://www.linkedin.com/company/smile-dental">LinkedIn</a>
    <a href="https://www.youtube.com/@smiledental">YouTube</a>
    <a href="https://www.tiktok.com/@smiledental">TikTok</a>
    """
    result = enrich_website("smile.com", fake_site({"https://smile.com": html}))

    assert result.socials == {
        "facebook": "https://www.facebook.com/SmileDentalPHX",
        "x": "https://twitter.com/smiledental",
        "instagram": "https://www.instagram.com/smiledental/",
        "linkedin": "https://www.linkedin.com/company/smile-dental",
        "youtube": "https://www.youtube.com/@smiledental",
        "tiktok": "https://www.tiktok.com/@smiledental",
    }


def test_social_key_rules():
    assert social_key("https://www.linkedin.com/in/jane-doe") == "linkedin"
    assert social_key("https://www.linkedin.com/feed/") is None
    assert social_key("https://facebook.com/") is None  # the network's homepage, not a profile
    assert social_key("https://www.youtube.com/watch?v=abc") is None
    assert social_key("https://example.com/facebook") is None


def test_phones_are_deduped_by_digits():
    html = """
    <a href="tel:+16025550101">Call</a>
    <p>Call (602) 555-0101 or 602.555.0199. Text: +1 602 555 0199</p>
    <p>Order #12345678901234 and zip 85004</p>
    """
    result = enrich_website("smile.com", fake_site({"https://smile.com": html}))

    assert result.phones == ["+16025550101", "602.555.0199"]


def test_homepage_failure_returns_error_not_exception():
    def broken(request):
        raise httpx.ConnectError("connection refused")

    client = httpx.Client(transport=httpx.MockTransport(broken))
    result = enrich_website("nowhere.test", client)

    assert result.error and "connection refused" in result.error
    assert result.emails == [] and result.phones == [] and result.socials == {}
    assert result.pages_fetched == 0

    # An HTTP error status is a failure too.
    result = enrich_website("smile.com", fake_site({}))
    assert result.error and "404" in result.error


def test_non_html_pages_are_skipped():
    pages = {
        "https://smile.com": '<a href="/contact.pdf">Contact form (PDF)</a><p>hi@smile.com</p>',
        "https://smile.com/contact.pdf": ("application/pdf", "pdf@smile.com"),
    }
    result = enrich_website("smile.com", fake_site(pages))

    assert result.emails == ["hi@smile.com"]
    assert result.pages_fetched == 1

    image = enrich_website("img.com", fake_site({"https://img.com": ("image/png", "x")}))
    assert image.error == "homepage is not HTML"


def test_enrich_many_returns_one_result_per_url():
    pages = {
        "https://a.com": "<p>hi@a.com</p>",
        "https://b.com": "<p>hi@b.com</p>",
    }
    urls = ["a.com", "b.com", "down.com"]

    results = enrich_many(urls, fake_site(pages), max_workers=2)

    assert list(results) == urls
    assert results["a.com"].emails == ["hi@a.com"]
    assert results["b.com"].emails == ["hi@b.com"]
    assert results["down.com"].error is not None
