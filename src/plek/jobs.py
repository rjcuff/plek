"""Background jobs for big leads pulls.

Crawling hundreds of websites takes minutes, longer than a web request
should stay open. So the agent starts a job, gets an id back at once, and
checks `GET /v1/jobs/<id>` until it's done.

Money: when the job is created we take the worst-case cost from the balance
(a reservation), so two big jobs can't both spend the same dollars. When the
job finishes we refund whatever it didn't use. If it fails, everything is
refunded.

Jobs run on a thread in the same server process. That's enough for one
server; a real queue can replace `run_in_background` later without changing
anything else.
"""

import json
import secrets
import threading
from datetime import datetime, timezone

from sqlmodel import Session

from plek import billing
from plek.models import Account, Job
from plek.service import Plek, PlekError, check_input


def create_job(db: Session, plek: Plek, account: Account, q: str, near: str, limit: int, verify: bool, source: str) -> Job:
    """Reserve the worst-case cost and save a queued job. Raises PlekError(402) if they can't afford it."""
    check_input(q, near, limit, source)
    reserve = plek.leads_max_cost(limit, verify, source)
    try:
        billing.charge(db, account, reserve)
    except billing.InsufficientBalance:
        plek.require_balance(account, reserve)  # raises the usual 402 with a top-up link
        raise
    job = Job(
        id="job_" + secrets.token_urlsafe(12),
        account_id=account.id,
        params_json=json.dumps({"q": q, "near": near, "limit": limit, "verify": verify, "source": source}),
        reserved_micro=reserve,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def run_job(engine, plek: Plek, job_id: str) -> None:
    """Do the work, store the result, refund the unused part of the reservation."""
    with Session(engine) as db:
        job = db.get(Job, job_id)
        account = db.get(Account, job.account_id)
        job.status = "running"
        db.commit()

        params = json.loads(job.params_json)
        try:
            result = plek.leads(db, account, prepaid=True, **params)
        except Exception as error:  # noqa: BLE001  (any failure must refund)
            billing.add_credit(db, account, job.reserved_micro)
            job.status = "failed"
            job.error = error.body["error"] if isinstance(error, PlekError) else "internal_error"
        else:
            result["balance_micro"] = billing.add_credit(db, account, job.reserved_micro - result["cost_micro"])
            job.charged_micro = result["cost_micro"]
            job.result_json = json.dumps(result)
            job.status = "done"  # set last, so a poller never sees "done" without a result
        job.finished_at = datetime.now(timezone.utc)
        db.commit()


def run_in_background(engine, plek: Plek, job_id: str) -> None:
    threading.Thread(target=run_job, args=(engine, plek, job_id), daemon=True).start()


def job_view(job: Job) -> dict:
    """What GET /v1/jobs/<id> returns."""
    view = {
        "job_id": job.id,
        "status": job.status,
        "params": json.loads(job.params_json),
        "reserved_micro": job.reserved_micro,
        "cost_micro": job.charged_micro,
    }
    if job.status == "done" and job.result_json:
        view["result"] = json.loads(job.result_json)
    if job.status == "failed":
        view["error"] = job.error
    return view
