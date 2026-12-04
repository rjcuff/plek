"""The public website and the two small endpoints it uses.

The website itself is a Next.js static export (see web/). Build it with
`pnpm build` in web/, and this module serves the files from web/out (or
PLEK_WEB_DIR). Without a build, the API still works and `/` says how to build.

Also here:
  GET  /v1/catalog  free and public, so agents can see what plek does and costs
  POST /waitlist    saves an email until sign-up and Stripe exist
"""

import re

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select

from plek import catalog
from plek.config import Settings
from plek.models import WaitlistEntry

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$", re.IGNORECASE)


def site_router(settings: Settings, engine) -> APIRouter:
    router = APIRouter()

    @router.get("/v1/catalog")
    def catalog_api():
        return catalog.catalog_json(settings)

    @router.post("/waitlist", include_in_schema=False)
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


def mount_website(app: FastAPI, web_dir) -> None:
    """Serve the built site at /. Call this last: it catches every path no route took."""
    if (web_dir / "index.html").exists():
        app.mount("/", StaticFiles(directory=web_dir, html=True), name="website")
        return

    @app.get("/", include_in_schema=False)
    def no_build():
        return PlainTextResponse("plek API is running. The website isn't built: run `pnpm build` in web/.")
