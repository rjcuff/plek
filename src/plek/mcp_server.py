"""The MCP server, mounted at /mcp on the same app as the REST API.

Agents that speak MCP (Claude Code, Cursor, ...) add
`{PUBLIC_URL}/mcp/` with an `X-Plek-Token` header and get these tools.
Each tool is a thin wrapper over `Plek` in service.py, so prices and rules
match the REST API exactly.
"""

from mcp.server.mcpserver import Context, MCPServer
from sqlmodel import Session

from plek import billing, jobs
from plek.models import Job
from plek.service import Plek, PlekError

INSTRUCTIONS = """plek finds local businesses (Google Maps data) and their contact details.
Prices: places $0.002 each from source="google" (live Google Maps) or $0.0005 from source="open" (open data);
leads add $0.003 when an email is found and $0.001 per verified email.
Every result includes cost_micro (1 USD = 1,000,000 micro): tell the user what each call cost.
Ask the user before any call that could cost more than $5. Business (B2B) use only.
If the balance runs out, call topup and give the human the link to pay."""


def build_mcp(plek: Plek, engine, job_runner=jobs.run_in_background, make_topup=None) -> MCPServer:
    """`make_topup(account, amount_usd)` returns a Stripe Checkout link; see accounts.start_topup."""
    mcp = MCPServer(name="plek", instructions=INSTRUCTIONS)

    def account_and_db(ctx: Context):
        """Find the caller's account from the X-Plek-Token header of this HTTP request."""
        request = ctx.request_context.request
        token = request.headers.get("x-plek-token", "") if request is not None else ""
        db = Session(engine)
        account = billing.account_for_key(db, token)
        if account is None:
            db.close()
            raise PlekError(401, "invalid_token", hint="Add your key as the X-Plek-Token header on the MCP connection.")
        return account, db

    def run(ctx: Context, work) -> dict:
        """Call into the service and turn plek errors into a dict the agent can read."""
        try:
            account, db = account_and_db(ctx)
        except PlekError as error:
            return error.body
        try:
            return work(db, account)
        except PlekError as error:
            return error.body
        finally:
            db.close()

    @mcp.tool()
    def balance(ctx: Context) -> dict:
        """Show the remaining prepaid balance. Free."""
        return run(ctx, lambda db, account: plek.balance(account))

    @mcp.tool()
    def search_places(query: str, near: str, ctx: Context, limit: int = 20, source: str = "google") -> dict:
        """Find local businesses, e.g. query='dentist', near='Phoenix, AZ'.

        Returns name, address, phone, website and category; source="google"
        adds rating and review count. Costs $0.002 per place (google) or
        $0.0005 per place (open). limit is 1-700.
        """
        return run(ctx, lambda db, account: plek.places(db, account, query, near, limit, source))

    @mcp.tool()
    def get_leads(query: str, near: str, ctx: Context, limit: int = 20, verify: bool = False, source: str = "google") -> dict:
        """Find local businesses plus emails, phones and social links from their websites.

        Costs $0.002 per place (google) or $0.0005 (open), +$0.003 for each
        place where an email is found, +$0.001 per verified email when
        verify=true. limit is 1-700. Slower than search_places: each
        website is visited.
        """
        return run(ctx, lambda db, account: plek.leads(db, account, query, near, limit, verify, source))

    @mcp.tool()
    def start_leads_job(query: str, near: str, ctx: Context, limit: int = 200, verify: bool = False, source: str = "google") -> dict:
        """Start a big leads pull (over ~50 places) in the background.

        The worst-case cost is reserved now and the unused part refunded when
        it finishes. Returns a job_id; call get_job every 10-20 seconds until
        status is 'done' or 'failed'.
        """
        def start(db, account):
            job = jobs.create_job(db, plek, account, query, near, limit, verify, source)
            job_runner(engine, plek, job.id)
            db.refresh(job)
            return jobs.job_view(job)

        return run(ctx, start)

    @mcp.tool()
    def get_job(job_id: str, ctx: Context) -> dict:
        """Check a background leads job. When status is 'done', the leads are in 'result'."""
        def view(db, account):
            job = db.get(Job, job_id)
            if job is None or job.account_id != account.id:
                return {"error": "job_not_found"}
            return jobs.job_view(job)

        return run(ctx, view)

    @mcp.tool()
    def topup(amount_usd: int, ctx: Context) -> dict:
        """Get a Stripe payment link that adds amount_usd ($5 to $1,000) to the balance.
        Give the link to the human; the credit appears a few seconds after they pay."""
        if make_topup is None:
            return {"error": "payments_unavailable"}
        return run(ctx, lambda db, account: make_topup(account, amount_usd))

    return mcp
