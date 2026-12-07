import httpx

from plek.enrich import USER_AGENT, decode_cfemail, enrich_many, enrich_website, is_junk_email, social_key


def cf_encode(email: str, key: int = 0x42) -> str:
    """Hide an email the way Cloudflare does: a key byte, then each byte XORed with it."""
    return f"{key:02x}" + "".join(f"{ord(c) ^ key:02x}" for c in email)


def fake_site(pages: dict[str, str | tuple[str, str]], requested: list[str] | None = None) -> httpx.Client:
    """A client whose requests are answered from `pages` ({url: html} or {url: (content_type, body)})."""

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
    assert is_junk_email("matthew@pbhs.com")  # the dental website vendor, not the practice
    assert not is_junk_email("office@smiledental.com")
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


def test_finds_emails_in_json_ld_and_spelled_out():
    html = """
    <script type="application/ld+json">{"@type": "Dentist", "email": "front@smiledental.com"}</script>
    <script>var tracker = "dev@vendor-cdn.com";</script>
    <p>Write to billing [at] smiledental [dot] com or lee(at)smiledental.com.</p>
    <p>Find us at facebook.com and say hi.</p>
    """
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": html}))

    assert result.emails == ["front@smiledental.com", "billing@smiledental.com", "lee@smiledental.com"]


def test_tries_contact_pages_that_are_not_linked_when_no_email_is_found():
    requested: list[str] = []
    pages = {
        "https://smiledental.com": "<p>Book a visit today.</p>",
        "https://smiledental.com/contact-us": "<p>hello@smiledental.com</p>",
    }
    result = enrich_website("smiledental.com", fake_site(pages, requested))

    assert result.emails == ["hello@smiledental.com"]
    assert "https://smiledental.com/contact" in requested
    assert result.pages_fetched == 2


def test_does_not_guess_pages_when_the_homepage_has_an_email():
    requested: list[str] = []
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": "<p>hi@smiledental.com</p>"}, requested))

    assert result.emails == ["hi@smiledental.com"]
    assert not any(url.endswith("/contact") for url in requested)


def test_falls_back_to_www_when_the_bare_domain_does_not_answer():
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "smiledental.com" and request.url.path != "/robots.txt":
            raise httpx.ConnectError("no answer")
        if request.url.host == "www.smiledental.com" and request.url.path == "/":
            return httpx.Response(200, headers={"content-type": "text/html"}, text="<p>hi@smiledental.com</p>")
        return httpx.Response(404)

    result = enrich_website("smiledental.com", httpx.Client(transport=httpx.MockTransport(handler)))

    assert result.error is None
    assert result.website == "https://smiledental.com"
    assert result.emails == ["hi@smiledental.com"]


def test_detects_what_the_homepage_runs_on():
    html = """
    <link rel="stylesheet" href="/wp-content/themes/roof/style.css">
    <script src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>
    <a href="https://calendly.com/smiledental/visit">Book</a>
    <p>hello@smiledental.com</p>
    """
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": html}))

    assert result.tech == ["wordpress", "calendly", "google_analytics"]


def test_plain_site_has_no_tech():
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": "<p>hi@smiledental.com</p>"}))
    assert result.tech == []


def test_site_health_of_a_dated_site():
    html = """
    <a href="tel:+16025550101">Call us</a>
    <p>hi@smiledental.com</p>
    <footer>&copy; 2014 - 2019 Smile Dental. All rights reserved.</footer>
    """
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": html}))

    assert result.site == {
        "https": True, "mobile_ready": False, "copyright_year": 2019, "contact_form": False, "click_to_call": True,
        "hiring": False,
    }


def test_site_health_sees_viewport_and_a_form_on_the_contact_page():
    home = """
    <meta name="viewport" content="width=device-width">
    <a href="/contact">Contact</a>
    <p>Copyright 2026 Smile Dental</p>
    """
    contact = '<form><input type="email" name="from"><textarea></textarea></form><p>hi@smiledental.com</p>'
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": home, "https://smiledental.com/contact": contact}))

    assert result.site["mobile_ready"] is True
    assert result.site["copyright_year"] == 2026
    assert result.site["contact_form"] is True
    assert result.site["click_to_call"] is False


def test_site_without_a_copyright_line_has_no_year():
    result = enrich_website("smiledental.com", fake_site({"https://smiledental.com": "<p>hi@smiledental.com</p>"}))
    assert result.site["copyright_year"] is None


def test_hiring_from_a_careers_link_a_hiring_line_or_a_job_board():
    def hiring(html):
        return enrich_website("smiledental.com", fake_site({"https://smiledental.com": html + "<p>hi@smiledental.com</p>"})).site["hiring"]

    assert hiring('<a href="/careers">Careers</a>')
    assert hiring('<a href="/team">Join Our Team</a>')
    assert hiring("<h2>We're hiring hygienists!</h2>")
    assert hiring('<a href="https://smiledental.applytojob.com/apply">Open roles</a>')
    assert not hiring('<a href="/about">About</a><p>Our team has 20 years of experience.</p>')
    assert not hiring('<a href="mailto:jobs@smiledental.com">Email</a>')  # an inbox isn't an opening
    assert not hiring('<a href="/recent-jobs">Recent Jobs</a><a href="/contact">Work with us</a>')  # projects, sales
