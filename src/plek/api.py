"""The HTTP app: REST API, MCP at /mcp and the agent setup files. Paid responses carry X-Plek-Cost-Micro."""

import contextlib
import threading
from pathlib import Path

from fastapi import Depends, FastAPI, Header, Query, Request
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlmodel import Session

from plek import billing
from plek.accounts import Resend, StripeCheckout, accounts_router, rotate_keys, start_topup
from plek.config import Settings, load_settings
from plek.db import create_tables, make_engine
from plek import free_credit, jobs
from plek.mailcheck import MailCheck
from plek.mailhost import MailHosts
from plek.mcp_server import build_mcp
from plek.models import Account, Job
from plek.service import MAX_LIMIT, Plek, PlekError
from plek.site import mount_website, site_router
from plek.sources.dataforseo import DataForSEO
from plek.sources.millionverifier import MillionVerifier
from plek.sources.npi import NPI
from plek.sources.inspections import Inspections
from plek.sources.tabc import TexasLiquorLicenses
from plek.sources.tdlr import TexasLicenses
from plek.rdap import DomainAges
from plek.sources.new_businesses import NewBusinesses
from plek.sources.contracts import FederalContracts
from plek.sources.overture import Overture

AGENT_DOCS = Path(__file__).parent / "agent_docs"

# The website only loads its own files. Next.js puts small inline scripts in each page, hence
# 'unsafe-inline' for scripts; no other site can run code here or frame the pages.
CONTENT_SECURITY_POLICY = "; ".join([
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
])


def default_enricher():
    import httpx

    from plek.enrich import enrich_many

    client = httpx.Client(timeout=10, follow_redirects=True)
    return lambda urls: enrich_many(urls, client)


def default_open_source(settings: Settings):
    """The Overture source, or None if its data hasn't been downloaded yet. Warms up in the background."""
    try:
        overture = Overture(settings.overture_dir)
    except FileNotFoundError:
        return None
    threading.Thread(target=overture.warm_up, daemon=True).start()
    return overture


def create_app(
    settings: Settings | None = None,
    engine=None,
    places_source=None,
    enricher=None,
    verifier=None,
    open_source=...,
    job_runner=None,
    mailer=None,
    checkout=None,
    mail_check=None,
    npi=None,
    licenses=None,
    domain_ages=None,
    new_business_source=None,
    mail_hosts=None,
    contract_source=None,
    liquor=None,
    inspections=None,
) -> FastAPI:
    """Build the app. Tests pass their own engine, fake providers, a fake mailer and Stripe, and a job runner that runs at once."""
    settings = settings or load_settings()
    engine = engine or make_engine(settings.database_url)
    create_tables(engine)
    free_credit.backfill(engine)
    plek = Plek(
        settings=settings,
        places_source=places_source or DataForSEO(settings.dataforseo_login, settings.dataforseo_password),
        enricher=enricher or default_enricher(),
        verifier=verifier or MillionVerifier(settings.millionverifier_key),
        # `...` means "not given": tests pass None to mean "no open data".
        open_source=default_open_source(settings) if open_source is ... else open_source,
        google_ready=places_source is not None or bool(settings.dataforseo_login),
        # Real DNS goes with the real web crawler. Tests that fake the crawler skip it unless they pass one.
        mail_check=mail_check or (MailCheck() if enricher is None else None),
        npi=npi or (NPI() if enricher is None else None),
        licenses=licenses or (TexasLicenses() if enricher is None else None),
        liquor=liquor or (TexasLiquorLicenses() if enricher is None else None),
        inspections=inspections or (Inspections() if enricher is None else None),
        domain_ages=domain_ages or (DomainAges() if enricher is None else None),
        mail_hosts=mail_hosts or (MailHosts() if enricher is None else None),
        new_business_source=new_business_source or (NewBusinesses() if enricher is None else None),
        contract_source=contract_source or (FederalContracts() if enricher is None else None),
    )

    job_runner = job_runner or jobs.run_in_background
    checkout = checkout or StripeCheckout(settings.stripe_secret_key)
    mailer = mailer or Resend(settings.resend_api_key, settings.email_from)
    mcp = build_mcp(
        plek, engine, job_runner,
        make_topup=lambda account, amount: start_topup(settings, checkout, account, amount),
        rotate=lambda db, account: rotate_keys(settings, mailer, db, account),
    )
    mcp_app = mcp.streamable_http_app(streamable_http_path="/", stateless_http=True, json_response=True, host="0.0.0.0")

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        # The MCP server needs its session manager running for the app's lifetime.
        async with mcp.session_manager.run():
            yield

    app = FastAPI(title="plek", summary="One key for local business data, built for AI agents.", lifespan=lifespan)
    app.mount("/mcp", mcp_app)
    app.include_router(site_router(settings, engine))
    app.include_router(
        accounts_router(
            settings,
            engine,
            mailer,
            checkout,
        )
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        headers = response.headers
        headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
        headers.setdefault("X-Content-Type-Options", "nosniff")
        headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        headers.setdefault("X-Frame-Options", "DENY")
        headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        # The API reference (/docs) loads Swagger from a CDN, so it keeps the default policy.
        if not request.url.path.startswith(("/docs", "/redoc")):
            headers.setdefault("Content-Security-Policy", CONTENT_SECURITY_POLICY)
        return response

    @app.exception_handler(PlekError)
    def handle_plek_error(request: Request, error: PlekError):
        return JSONResponse(status_code=error.status, content=error.body)

    def get_db():
        with Session(engine) as db:
            yield db

    def get_account(db: Session = Depends(get_db), x_plek_token: str = Header(default="")) -> Account:
        account = billing.account_for_key(db, x_plek_token)
        if account is None:
            raise PlekError(401, "invalid_token", hint="Send your key in the X-Plek-Token header.")
        return account

    def paid(result: dict) -> JSONResponse:
        return JSONResponse(content=result, headers={"X-Plek-Cost-Micro": str(result["cost_micro"])})

    # --- agent setup files (llms.txt, skill.md, install.sh) ---------------

    def agent_doc(name: str, media_type: str = "text/plain") -> PlainTextResponse:
        text = (AGENT_DOCS / name).read_text().replace("{PUBLIC_URL}", settings.public_url)
        return PlainTextResponse(text, media_type=f"{media_type}; charset=utf-8")

    @app.get("/llms.txt", include_in_schema=False)
    def llms_txt():
        return agent_doc("llms.txt")

    @app.get("/skill.md", include_in_schema=False)
    def skill_md():
        return agent_doc("skill.md", "text/markdown")

    @app.get("/install.sh", include_in_schema=False)
    def install_sh():
        return agent_doc("install.sh", "text/x-shellscript")

    # --- API ---------------------------------------------------------------

    @app.get("/health")
    def health():
        return {"ok": True}

    @app.get("/v1/balance")
    def balance(account: Account = Depends(get_account)):
        return plek.balance(account)

    @app.get("/v1/places")
    def places(
        q: str = Query(min_length=1, max_length=200, description="What to look for, e.g. 'dentist'"),
        near: str = Query(min_length=1, max_length=200, description="Where, e.g. 'Phoenix, AZ'"),
        limit: int = Query(default=100, ge=1, le=MAX_LIMIT),
        source: str | None = Query(default=None, description="'google' (live Maps, $0.002/place) or 'open' (open data, $0.0005/place). Default: google when available, else open"),
        db: Session = Depends(get_db),
        account: Account = Depends(get_account),
    ):
        return paid(plek.places(db, account, q, near, limit, source))

    @app.get("/v1/leads")
    def leads(
        q: str = Query(min_length=1, max_length=200),
        near: str = Query(min_length=1, max_length=200),
        limit: int = Query(default=50, ge=1, le=MAX_LIMIT),
        verify: bool = Query(default=False, description="Verify the best email of each lead"),
        source: str | None = Query(default=None, description="'google' or 'open'"),
        db: Session = Depends(get_db),
        account: Account = Depends(get_account),
    ):
        return paid(plek.leads(db, account, q, near, limit, verify, source))

    @app.get("/v1/new-businesses")
    def new_businesses(
        near: str = Query(min_length=1, max_length=200, description="City: any Texas city (\"Plano, TX\"), Los Angeles, San Francisco, Chicago or Seattle"),
        q: str = Query(default="", max_length=200, description="Optional kind of business, e.g. 'restaurant' or 'roofer'"),
        days: int = Query(default=30, ge=1, le=365, description="How far back to look"),
        limit: int = Query(default=100, ge=1, le=MAX_LIMIT),
        db: Session = Depends(get_db),
        account: Account = Depends(get_account),
    ):
        """Businesses that just opened, newest first, with owner names where the city publishes them. $0.0005 each."""
        return paid(plek.new_businesses(db, account, q, near, days, limit))

    @app.get("/v1/contracts")
    def contracts(
        near: str = Query(min_length=1, max_length=200, description="US city and state, like 'Dallas, TX', or a state"),
        q: str = Query(default="", max_length=200, description="Optional kind of business, e.g. 'roofing' or 'janitorial'"),
        days: int = Query(default=180, ge=1, le=365, description="How far back to look"),
        limit: int = Query(default=100, ge=1, le=MAX_LIMIT),
        db: Session = Depends(get_db),
        account: Account = Depends(get_account),
    ):
        """Local businesses that won federal contracts, newest first: total won, awards, agencies. $0.0005 each."""
        return paid(plek.contracts(db, account, q, near, days, limit))

    @app.post("/v1/jobs/leads", status_code=202)
    def start_leads_job(
        q: str = Query(min_length=1, max_length=200),
        near: str = Query(min_length=1, max_length=200),
        limit: int = Query(default=200, ge=1, le=MAX_LIMIT),
        verify: bool = Query(default=False),
        source: str | None = Query(default=None),
        db: Session = Depends(get_db),
        account: Account = Depends(get_account),
    ):
        """Start a big leads pull in the background. Poll GET /v1/jobs/{job_id}."""
        job = jobs.create_job(db, plek, account, q, near, limit, verify, source)
        job_runner(engine, plek, job.id)
        db.refresh(job)
        return {**jobs.job_view(job), "poll_url": f"{settings.public_url}/v1/jobs/{job.id}"}

    @app.get("/v1/jobs/{job_id}")
    def get_job(job_id: str, db: Session = Depends(get_db), account: Account = Depends(get_account)):
        job = db.get(Job, job_id)
        if job is None or job.account_id != account.id:
            raise PlekError(404, "job_not_found")
        return jobs.job_view(job)

    mount_website(app, Path(settings.web_dir))  # last: it catches every other path
    return app
