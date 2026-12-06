import csv
import json
import stat

import httpx
import pytest

from plek import cli

PLACES = [
    {
        "name": "Smile Dental of Phoenix, a very long business name indeed",
        "phone": "+1 602-555-0101",
        "website": "https://smiledental.example.com/",
        "address": "1 Main St",
        "city": "Phoenix",
        "region": "AZ",
        "postal_code": "85001",
        "rating": 4.8,
        "review_count": 120,
        "google_place_id": "gp1",
    },
    {"name": "Bare Dentist", "phone": None, "website": None, "rating": None, "review_count": None},
]


@pytest.fixture(autouse=True)
def config_dir(tmp_path, monkeypatch):
    """Every test gets its own empty config dir and no PLEK_* env from the shell."""
    monkeypatch.setenv("PLEK_CONFIG_DIR", str(tmp_path))
    monkeypatch.delenv("PLEK_TOKEN", raising=False)
    monkeypatch.delenv("PLEK_API_URL", raising=False)
    return tmp_path


def fake_api(handler, token="plek_test"):
    """An httpx client whose requests go to `handler` instead of the network."""
    return httpx.Client(
        base_url="https://plek.test",
        headers={"X-Plek-Token": token},
        transport=httpx.MockTransport(handler),
    )


def reply(status, body):
    return lambda request: httpx.Response(status, json=body)


def places_reply(places=PLACES):
    return {"query": "dentist", "near": "Phoenix, AZ", "count": len(places),
            "cost_micro": 4_000, "balance_micro": 996_000, "places": places}


def test_login_verifies_key_and_saves_config_privately(config_dir):
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json={"balance_micro": 5_000_000, "balance_usd": 5.0})

    code = cli.main(["login", "--token", "plek_new", "--api-url", "https://plek.test"],
                    client=fake_api(handler, token="plek_old"))

    assert code == 0
    assert seen[0].url.path == "/v1/balance"
    assert seen[0].headers["X-Plek-Token"] == "plek_new"
    path = config_dir / "config.json"
    assert json.loads(path.read_text()) == {"api_url": "https://plek.test", "token": "plek_new"}
    assert stat.S_IMODE(path.stat().st_mode) == 0o600


def test_login_prompts_for_key(monkeypatch, capsys, config_dir):
    monkeypatch.setattr(cli.getpass, "getpass", lambda prompt: "plek_typed")
    client = fake_api(reply(200, {"balance_micro": 1_230_000}))

    assert cli.main(["login"], client=client) == 0
    assert "Logged in. Balance $1.23" in capsys.readouterr().out
    assert json.loads((config_dir / "config.json").read_text())["token"] == "plek_typed"


def test_login_with_rejected_key_saves_nothing(capsys, config_dir):
    client = fake_api(reply(401, {"error": "invalid_token"}))

    assert cli.main(["login", "--token", "plek_bad"], client=client) == 1
    assert "Your key was rejected" in capsys.readouterr().err
    assert not (config_dir / "config.json").exists()


def test_env_overrides_config(monkeypatch):
    cli.save_config("https://from-config.test", "plek_config")
    assert cli.resolve_settings() == ("https://from-config.test", "plek_config")

    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    monkeypatch.setenv("PLEK_API_URL", "https://from-env.test")
    assert cli.resolve_settings() == ("https://from-env.test", "plek_env")


def test_defaults_when_nothing_is_set():
    assert cli.resolve_settings() == ("https://useplek.com", None)


def test_not_logged_in(capsys):
    assert cli.main(["balance"]) == 1
    assert "Not logged in. Run: plek login" in capsys.readouterr().err


def test_balance(monkeypatch, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    assert cli.main(["balance"], client=fake_api(reply(200, {"balance_micro": 2_500_000}))) == 0
    assert capsys.readouterr().out.strip() == "Balance $2.50"


def test_search_prints_table_and_cost_line(monkeypatch, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json=places_reply())

    assert cli.main(["search", "dentist", "--near", "Phoenix, AZ"], client=fake_api(handler)) == 0

    params = seen[0].url.params
    assert seen[0].url.path == "/v1/places"
    assert (params["q"], params["near"], params["limit"]) == ("dentist", "Phoenix, AZ", "20")

    out, err = capsys.readouterr()
    lines = out.splitlines()
    assert lines[0].split() == ["name", "phone", "website", "rating", "reviews"]
    assert "Smile Dental of Phoenix, a very…" in lines[1]  # long names are cut
    assert "a very long business name indeed" not in out
    assert "4.8" in lines[1] and "120" in lines[1]
    assert lines[2].strip() == "Bare Dentist"  # missing values are blank, not "None"
    assert err.strip() == "cost $0.0040 · balance $0.9960"


def test_search_json(monkeypatch, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    assert cli.main(["search", "dentist", "--near", "Phoenix", "--json"],
                    client=fake_api(reply(200, places_reply()))) == 0
    out, err = capsys.readouterr()
    assert json.loads(out) == places_reply()
    assert "cost $0.0040" in err


def test_search_csv(monkeypatch, tmp_path, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    path = tmp_path / "out.csv"
    assert cli.main(["search", "dentist", "--near", "Phoenix", "--csv", str(path)],
                    client=fake_api(reply(200, places_reply()))) == 0

    rows = list(csv.DictReader(path.open()))
    assert list(rows[0]) == cli.SEARCH_CSV_COLUMNS
    assert rows[0]["name"] == PLACES[0]["name"]  # full value, not truncated
    assert rows[0]["postal_code"] == "85001"
    assert rows[1]["phone"] == ""
    assert "cost $0.0040" in capsys.readouterr().err


def test_leads_csv(monkeypatch, tmp_path):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    leads = [
        {
            **PLACES[0],
            "emails": ["info@smile.example"],
            "verified_emails": [
                {"email": "bad@smile.example", "status": "invalid"},
                {"email": "dr@smile.example", "status": "valid"},
            ],
            "socials": {"facebook": "https://facebook.com/smile", "instagram": "https://instagram.com/smile"},
        },
        {"name": "No Contact Dental"},  # leads with nothing found must not break
    ]
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json=places_reply(leads))

    path = tmp_path / "leads.csv"
    code = cli.main(["leads", "dentist", "--near", "Phoenix", "--verify", "--csv", str(path)],
                    client=fake_api(handler))

    assert code == 0
    assert seen[0].url.path == "/v1/leads"
    assert seen[0].url.params["verify"] == "true"
    assert seen[0].url.params["limit"] == "50"
    rows = list(csv.DictReader(path.open()))
    assert list(rows[0]) == cli.LEADS_CSV_COLUMNS
    assert rows[0]["email"] == "dr@smile.example"
    assert rows[0]["all_emails"] == "info@smile.example; bad@smile.example; dr@smile.example"
    assert rows[0]["facebook"] == "https://facebook.com/smile"
    assert rows[0]["linkedin"] == ""
    assert rows[1]["name"] == "No Contact Dental"
    assert rows[1]["email"] == ""


def test_leads_without_verify_sends_false(monkeypatch):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json=places_reply([]))

    assert cli.main(["leads", "dentist", "--near", "Phoenix"], client=fake_api(handler)) == 0
    assert seen[0].url.params["verify"] == "false"


@pytest.mark.parametrize(
    "status, body, code, message",
    [
        (401, {"error": "invalid_token"}, 1, "Your key was rejected. Run: plek login"),
        (
            402,
            {"error": "insufficient_balance", "balance_micro": 10_000, "needed_micro": 40_000,
             "topup_url": "https://useplek.com/topup"},
            2,
            "Balance too low ($0.0400 needed, $0.0100 left). Add credit: plek topup 20",
        ),
        (502, {"error": "upstream_failed", "detail": "down"}, 3, "The data provider failed; you were not charged."),
    ],
)
def test_api_errors(monkeypatch, capsys, status, body, code, message):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")
    assert cli.main(["search", "dentist", "--near", "Phoenix"], client=fake_api(reply(status, body))) == code
    out, err = capsys.readouterr()
    assert err.strip() == message
    assert out == ""


def test_network_error(monkeypatch, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_env")

    def handler(request):
        raise httpx.ConnectError("connection refused")

    assert cli.main(["balance"], client=fake_api(handler)) == 3
    assert "Could not reach https://plek.test" in capsys.readouterr().err


def test_version(capsys):
    with pytest.raises(SystemExit) as exit_info:
        cli.main(["--version"])
    assert exit_info.value.code == 0
    assert capsys.readouterr().out.startswith("plek ")


def test_source_flag_is_sent(tmp_path, monkeypatch):
    """--source open reaches the API; without it the server picks the source."""
    import httpx
    from plek.cli import main

    seen = []

    def handler(request):
        seen.append(dict(request.url.params))
        return httpx.Response(200, json={"count": 0, "cost_micro": 0, "balance_micro": 1, "places": []})

    monkeypatch.setenv("PLEK_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("PLEK_TOKEN", "plek_test")
    client = httpx.Client(base_url="https://plek.test", transport=httpx.MockTransport(handler))
    main(["search", "dentist", "--near", "Phoenix, AZ", "--source", "open"], client=client)
    main(["leads", "dentist", "--near", "Phoenix, AZ"], client=client)
    assert seen[0]["source"] == "open"
    assert "source" not in seen[1]


def test_big_leads_pull_runs_as_a_job(tmp_path, monkeypatch, capsys):
    import httpx
    from plek import cli

    polls = {"n": 0}
    result = {"count": 1, "cost_micro": 5_000, "balance_micro": 995_000,
              "places": [{"name": "Sunrise", "emails": ["a@sunrise.example"], "phones": [], "socials": {}}]}

    def handler(request):
        if request.method == "POST":
            assert request.url.path == "/v1/jobs/leads"
            assert request.url.params["limit"] == "200"
            return httpx.Response(202, json={"job_id": "job_1", "status": "queued", "reserved_micro": 1_000_000, "cost_micro": 0})
        polls["n"] += 1
        status = "running" if polls["n"] < 2 else "done"
        body = {"job_id": "job_1", "status": status, "reserved_micro": 1_000_000, "cost_micro": 5_000}
        if status == "done":
            body["result"] = result
        return httpx.Response(200, json=body)

    monkeypatch.setenv("PLEK_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("PLEK_TOKEN", "plek_test")
    monkeypatch.setattr(cli, "POLL_SECONDS", 0)
    client = httpx.Client(base_url="https://plek.test", transport=httpx.MockTransport(handler))

    code = cli.main(["leads", "dentist", "--near", "Phoenix, AZ", "--limit", "200", "--json"], client=client)

    out = capsys.readouterr()
    assert code in (0, None)
    assert "Started job job_1" in out.err
    assert "cost $0.0050" in out.err
    assert '"a@sunrise.example"' in out.out
    assert polls["n"] == 2


def test_failed_job_message(tmp_path, monkeypatch, capsys):
    import httpx
    from plek import cli

    def handler(request):
        if request.method == "POST":
            return httpx.Response(202, json={"job_id": "job_2", "status": "queued", "reserved_micro": 10, "cost_micro": 0})
        return httpx.Response(200, json={"job_id": "job_2", "status": "failed", "error": "upstream_failed",
                                         "reserved_micro": 10, "cost_micro": 0})

    monkeypatch.setenv("PLEK_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("PLEK_TOKEN", "plek_test")
    monkeypatch.setattr(cli, "POLL_SECONDS", 0)
    client = httpx.Client(base_url="https://plek.test", transport=httpx.MockTransport(handler))
    code = cli.main(["leads", "dentist", "--near", "Phoenix", "--limit", "100"], client=client)
    assert code == 3
    assert "refunded" in capsys.readouterr().err


def test_signup_posts_email_without_needing_a_key(capsys):
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json={"ok": True, "sent_to": "ann@agency.com"})

    assert cli.main(["signup", "ann@agency.com"], client=fake_api(handler, token="")) == 0
    assert seen[0].url.path == "/v1/signup"
    assert json.loads(seen[0].content) == {"email": "ann@agency.com"}
    assert "on its way to ann@agency.com" in capsys.readouterr().out


def test_topup_prints_the_payment_link(monkeypatch, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_test")
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json={"url": "https://checkout.stripe.test/s/1", "amount_usd": 20})

    assert cli.main(["topup", "20", "--no-browser"], client=fake_api(handler)) == 0
    assert json.loads(seen[0].content) == {"amount_usd": 20}
    assert "Pay here to add $20: https://checkout.stripe.test/s/1" in capsys.readouterr().out


def test_topup_shows_the_server_hint(monkeypatch, capsys):
    monkeypatch.setenv("PLEK_TOKEN", "plek_test")
    handler = reply(422, {"error": "invalid_amount", "hint": "Top up between $5 and $1000."})
    assert cli.main(["topup", "2", "--no-browser"], client=fake_api(handler)) == 1
    assert "Top up between $5 and $1000." in capsys.readouterr().err


def test_rotate_posts_and_says_where_the_new_key_went(capsys, monkeypatch):
    monkeypatch.setenv("PLEK_TOKEN", "plek_test")
    seen = []

    def handler(request):
        seen.append((request.method, request.url.path, request.headers["X-Plek-Token"]))
        return httpx.Response(200, json={"ok": True, "revoked": 2, "sent_to": "ann@agency.com"})

    assert cli.main(["rotate"], client=fake_api(handler)) == 0
    assert seen == [("POST", "/v1/keys/rotate", "plek_test")]
    out = capsys.readouterr().out
    assert "Revoked 2 key(s)" in out and "ann@agency.com" in out
