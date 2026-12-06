"""The MCP server at /mcp: same prices and rules as the REST API."""

import json

from test_api import FakeSource, make_client

MCP_HEADERS = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json"}


def rpc(client, headers, method, params=None, id=1):
    response = client.post("/mcp/", headers={**MCP_HEADERS, **headers}, json={"jsonrpc": "2.0", "id": id, "method": method, "params": params or {}})
    assert response.status_code == 200, response.text
    return response.json()


def initialize(client, headers):
    return rpc(client, headers, "initialize", {
        "protocolVersion": "2025-06-18",
        "capabilities": {},
        "clientInfo": {"name": "test", "version": "0"},
    })


def call_tool(client, headers, name, arguments):
    result = rpc(client, headers, "tools/call", {"name": name, "arguments": arguments}, id=2)["result"]
    return json.loads(result["content"][0]["text"])


def test_mcp_lists_tools_and_searches(engine):
    client, headers = make_client(engine, FakeSource())
    with client:  # runs the app lifespan, which starts the MCP session manager
        initialize(client, headers)
        tools = {t["name"] for t in rpc(client, headers, "tools/list")["result"]["tools"]}
        assert {"balance", "search_places", "get_leads"} <= tools

        result = call_tool(client, headers, "search_places", {"query": "dentist", "near": "Phoenix, AZ", "limit": 10})
        assert result["count"] == 2
        assert result["cost_micro"] == 4_000

        assert call_tool(client, headers, "balance", {})["balance_micro"] == 996_000


def test_mcp_rejects_missing_token(engine):
    client, _ = make_client(engine, FakeSource())
    with client:
        initialize(client, {})
        result = call_tool(client, {}, "balance", {})
        assert result["error"] == "invalid_token"


def test_mcp_returns_402_body_as_data(engine):
    client, headers = make_client(engine, FakeSource(), balance_micro=0)
    with client:
        initialize(client, headers)
        result = call_tool(client, headers, "search_places", {"query": "dentist", "near": "Phoenix"})
        assert result["error"] == "insufficient_balance"
        assert result["topup_url"] == "https://plek.test/topup"


def test_mcp_leads_job_tools(engine):
    from test_leads import fake_enricher

    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher)
    with client:
        initialize(client, headers)
        job = call_tool(client, headers, "start_leads_job", {"query": "dentist", "near": "Phoenix, AZ", "limit": 10})
        assert job["job_id"].startswith("job_")
        done = call_tool(client, headers, "get_job", {"job_id": job["job_id"]})
        assert done["status"] == "done"
        assert done["result"]["with_email"] == 1
        assert call_tool(client, headers, "get_job", {"job_id": "job_nope"}) == {"error": "job_not_found"}


def test_mcp_topup_tool(engine):
    from fastapi.testclient import TestClient

    from plek import billing
    from plek.api import create_app
    from sqlmodel import Session
    from test_accounts import PAYMENTS, FakeCheckout
    from test_api import NoVerifier, no_websites

    with Session(engine) as db:
        key = billing.create_api_key(db, billing.create_account(db, "ann@agency.com", 0))
    app = create_app(PAYMENTS, engine=engine, places_source=FakeSource(), enricher=no_websites,
                     verifier=NoVerifier(), open_source=None, checkout=FakeCheckout())
    headers = {"X-Plek-Token": key}
    with TestClient(app) as client:
        initialize(client, headers)
        assert call_tool(client, headers, "topup", {"amount_usd": 25}) == {"url": "https://checkout.stripe.test/s/1", "amount_usd": 25}
        assert call_tool(client, headers, "topup", {"amount_usd": 1})["error"] == "invalid_amount"


def test_mcp_rotate_key_tool_emails_the_new_key_and_kills_the_old(engine):
    from fastapi.testclient import TestClient

    from plek import billing
    from plek.api import create_app
    from sqlmodel import Session
    from test_accounts import FakeMailer
    from test_api import SETTINGS, NoVerifier, no_websites

    with Session(engine) as db:
        key = billing.create_api_key(db, billing.create_account(db, "ann@agency.com", 0))
    mailer = FakeMailer()
    app = create_app(SETTINGS, engine=engine, places_source=FakeSource(), enricher=no_websites,
                     verifier=NoVerifier(), open_source=None, mailer=mailer)
    headers = {"X-Plek-Token": key}
    with TestClient(app) as client:
        initialize(client, headers)
        result = call_tool(client, headers, "rotate_key", {})
        assert result == {"ok": True, "revoked": 1, "sent_to": "ann@agency.com"}
        assert "plek_" not in json.dumps(result)  # the new key only goes by email
        assert mailer.key() != key
        assert call_tool(client, headers, "balance", {})["error"] == "invalid_token"
