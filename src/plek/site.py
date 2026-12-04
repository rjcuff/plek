"""The public website: home, catalog, use cases, quickstart, compare, waitlist.

Pages are Jinja2 templates in web/templates sharing one layout (base.html)
and one stylesheet (web/static/site.css). Prices on every page come from
catalog.py, which reads Settings, so they always match what the API charges.
"""

import re
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.templating import Jinja2Templates
from sqlmodel import Session, select

from plek import catalog
from plek.config import Settings
from plek.models import WaitlistEntry

WEB = Path(__file__).parent / "web"
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$", re.IGNORECASE)


def site_router(settings: Settings, engine) -> APIRouter:
    templates = Jinja2Templates(directory=WEB / "templates")
    router = APIRouter(include_in_schema=False)

    def page(request: Request, name: str, **context) -> HTMLResponse:
        return templates.TemplateResponse(
            request,
            name,
            {
                "public_url": settings.public_url,
                "endpoints": catalog.endpoints(settings),
                "sources": catalog.SOURCES,
                "prices": {
                    "open": catalog.per_1k(settings.price_per_open_place_micro),
                    "google": catalog.per_1k(settings.price_per_place_micro),
                    "email": catalog.per_1k(settings.price_per_email_lead_micro),
                    "verify": catalog.per_1k(settings.price_per_verify_micro),
                    "open_micro": settings.price_per_open_place_micro,
                    "google_micro": settings.price_per_place_micro,
                    "email_micro": settings.price_per_email_lead_micro,
                    "verify_micro": settings.price_per_verify_micro,
                },
                **context,
            },
        )

    @router.get("/")
    def home(request: Request):
        return page(request, "home.html")

    @router.get("/catalog")
    def catalog_page(request: Request):
        return page(request, "catalog.html", title="Catalog")

    @router.get("/use-cases")
    def use_cases(request: Request):
        return page(request, "use_cases.html", title="Use cases")

    @router.get("/quickstart")
    def quickstart(request: Request):
        return page(request, "quickstart.html", title="Quickstart")

    @router.get("/compare")
    def compare(request: Request):
        return page(request, "compare.html", title="Compare")

    @router.get("/v1/catalog")
    def catalog_api():
        """Free and public, so agents can see what plek does and costs before signing up."""
        return catalog.catalog_json(settings)

    @router.post("/waitlist")
    async def join_waitlist(request: Request):
        form = await request.json()
        email = str(form.get("email", "")).strip().lower()
        use_case = str(form.get("use_case", "")).strip()[:500]
        if not EMAIL.match(email) or len(email) > 254:
            return JSONResponse({"error": "invalid_email"}, status_code=422)
        with Session(engine) as db:
            if db.exec(select(WaitlistEntry).where(WaitlistEntry.email == email)).first() is None:
                db.add(WaitlistEntry(email=email, use_case=use_case))
                db.commit()
        # Same answer whether or not they were already on the list.
        return {"ok": True}

    return router
