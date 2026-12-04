"""Entry point for the server: `uvicorn plek.main:app`."""

from plek.api import create_app

app = create_app()
