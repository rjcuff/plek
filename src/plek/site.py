"""The public website, and the free catalog endpoint it uses.

The website itself is a Next.js static export (see web/). Build it with
`pnpm build` in web/, and this module serves the files from web/out (or
PLEK_WEB_DIR). Without a build, the API still works and `/` says how to build.

Also here: GET /v1/catalog, free and public, so agents can see what plek does and costs.
"""

from fastapi import APIRouter, FastAPI
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from plek import catalog
from plek.config import Settings


def site_router(settings: Settings, engine) -> APIRouter:
    router = APIRouter()

    @router.get("/v1/catalog")
    def catalog_api():
        return catalog.catalog_json(settings)

    return router


def mount_website(app: FastAPI, web_dir) -> None:
    """Serve the built site at /. Call this last: it catches every path no route took."""
    if (web_dir / "index.html").exists():
        app.mount("/", StaticFiles(directory=web_dir, html=True), name="website")
        return

    @app.get("/", include_in_schema=False)
    def no_build():
        return PlainTextResponse("plek API is running. The website isn't built: run `pnpm build` in web/.")
