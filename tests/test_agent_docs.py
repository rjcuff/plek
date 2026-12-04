"""The files an agent reads after 'set up plek - <url>/llms.txt'."""

from test_api import FakeSource, make_client


def test_agent_docs_are_served_with_our_url(engine):
    client, _ = make_client(engine, FakeSource())
    for path in ["/llms.txt", "/skill.md", "/install.sh"]:
        response = client.get(path)
        assert response.status_code == 200, path
        assert "{PUBLIC_URL}" not in response.text, path

    llms = client.get("/llms.txt").text
    assert "https://plek.test/install.sh" in llms
    assert "https://plek.test/skill.md" in llms
    assert client.get("/install.sh").text.startswith("#!/bin/sh")
