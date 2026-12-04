"""Website plumbing: catalog JSON, waitlist, and serving the Next.js build."""

import json
from pathlib import Path

from sqlmodel import Session, select

from plek.api import create_app
from plek.catalog import catalog_json, per_1k
from plek.config import Settings
from plek.models import WaitlistEntry
from test_api import FakeSource, make_client
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent


def test_price_format():
    assert per_1k(500) == "$0.50 / 1K"
    assert per_1k(2000) == "$2 / 1K"
    assert per_1k(1250) == "$1.25 / 1K"


def test_catalog_json_is_public_and_matches_prices(engine):
    client, _ = make_client(engine, FakeSource())
    body = client.get("/v1/catalog").json()
    by_id = {e["id"]: e for e in body["endpoints"]}
    assert by_id["places.open"]["price_micro"] == 500
    assert by_id["places.google"]["price_micro"] == 2_000
    assert by_id["leads"]["price_micro"] == 3_000
    assert by_id["leads.verify"]["price_micro"] == 1_000
    assert {s["name"] for s in body["sources"]} >= {"Overture Maps", "MillionVerifier"}


def test_website_catalog_file_is_current():
    """web/lib/catalog.json feeds the website. Re-run scripts/export_catalog.py if this fails."""
    saved = json.loads((ROOT / "web" / "lib" / "catalog.json").read_text())
    assert saved == catalog_json(Settings())


def test_waitlist_saves_once_and_rejects_bad_email(engine):
    client, _ = make_client(engine, FakeSource())
    assert client.post("/waitlist", json={"email": "Ann@Agency.com", "use_case": "roofers"}).json() == {"ok": True}
    assert client.post("/waitlist", json={"email": "ann@agency.com"}).json() == {"ok": True}  # duplicate, same answer
    assert client.post("/waitlist", json={"email": "not-an-email"}).status_code == 422
    with Session(engine) as db:
        entries = db.exec(select(WaitlistEntry)).all()
    assert [(e.email, e.use_case) for e in entries] == [("ann@agency.com", "roofers")]


def build_app(engine, web_dir):
    settings = Settings(database_url="sqlite://", public_url="https://plek.test", web_dir=str(web_dir))
    return TestClient(create_app(settings, engine=engine, places_source=FakeSource(), enricher=lambda u: None, verifier=object(), open_source=None))


def test_serves_built_site_without_hiding_the_api(engine, tmp_path):
    (tmp_path / "index.html").write_text("<h1>plek home</h1>")
    (tmp_path / "catalog").mkdir()
    (tmp_path / "catalog" / "index.html").write_text("<h1>catalog page</h1>")
    client = build_app(engine, tmp_path)
    assert "plek home" in client.get("/").text
    assert "catalog page" in client.get("/catalog/").text
    assert "catalog page" in client.get("/catalog").text  # redirected to the slash
    assert client.get("/health").status_code == 200
    assert client.get("/llms.txt").text.startswith("#")
    assert client.get("/v1/catalog").status_code == 200


def test_without_a_build_home_says_how_to_build(engine, tmp_path):
    client = build_app(engine, tmp_path / "missing")
    assert "pnpm build" in client.get("/").text
