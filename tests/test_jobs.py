"""Background leads jobs: reserve the worst case, refund the rest."""

from sqlmodel import Session, func, select

from plek.models import Job
from test_api import FakeSource, make_client
from test_leads import fake_enricher

PARAMS = {"q": "dentist", "near": "Phoenix, AZ", "limit": 10}


def test_job_reserves_then_refunds_unused(engine):
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher)

    started = client.post("/v1/jobs/leads", params=PARAMS, headers=headers)
    assert started.status_code == 202
    job = started.json()
    assert job["reserved_micro"] == 10 * (2_000 + 3_000)  # worst case, no verify
    assert job["poll_url"] == f"https://plek.test/v1/jobs/{job['job_id']}"

    done = client.get(f"/v1/jobs/{job['job_id']}", headers=headers).json()
    assert done["status"] == "done"
    assert done["cost_micro"] == 7_000  # same as the direct /v1/leads call
    assert done["result"]["count"] == 2
    assert done["result"]["places"][0]["emails"][0] == "hello@sunrisedental.example"
    # Only the real cost left the balance.
    assert client.get("/v1/balance", headers=headers).json()["balance_micro"] == 1_000_000 - 7_000
    assert done["result"]["balance_micro"] == 993_000


def test_failed_job_refunds_everything(engine):
    client, headers = make_client(engine, FakeSource(fail=True))
    job = client.post("/v1/jobs/leads", params=PARAMS, headers=headers).json()
    done = client.get(f"/v1/jobs/{job['job_id']}", headers=headers).json()
    assert done["status"] == "failed"
    assert done["error"] == "upstream_failed"
    assert client.get("/v1/balance", headers=headers).json()["balance_micro"] == 1_000_000


def test_job_needs_the_worst_case_up_front(engine):
    client, headers = make_client(engine, FakeSource(), balance_micro=49_999)
    response = client.post("/v1/jobs/leads", params=PARAMS, headers=headers)
    assert response.status_code == 402
    assert response.json()["needed_micro"] == 50_000
    with Session(engine) as db:
        assert db.exec(select(func.count()).select_from(Job)).one() == 0


def test_jobs_are_private_to_their_account(engine):
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher)
    job = client.post("/v1/jobs/leads", params=PARAMS, headers=headers).json()

    from plek import billing
    with Session(engine) as db:
        other = billing.create_api_key(db, billing.create_account(db, "other@example.com"))
    assert client.get(f"/v1/jobs/{job['job_id']}", headers={"X-Plek-Token": other}).status_code == 404
    assert client.get("/v1/jobs/job_nope", headers=headers).status_code == 404


def test_queued_job_view_has_no_result_yet(engine):
    """A job the runner hasn't picked up yet: reserved, queued, no result."""
    client, headers = make_client(engine, FakeSource(), job_runner=lambda engine, plek, job_id: None)
    job = client.post("/v1/jobs/leads", params=PARAMS, headers=headers).json()
    assert job["status"] == "queued"
    assert "result" not in job
    assert client.get("/v1/balance", headers=headers).json()["balance_micro"] == 1_000_000 - 50_000
