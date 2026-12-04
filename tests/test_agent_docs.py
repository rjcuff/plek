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


def test_llms_txt_covers_signup_openclaw_and_topup(engine):
    client, _ = make_client(engine, FakeSource())
    llms = client.get("/llms.txt").text
    assert "https://plek.test/v1/signup" in llms
    assert "openclaw skills install" in llms
    assert "plek topup" in llms


def test_skill_has_openclaw_metadata(engine):
    client, _ = make_client(engine, FakeSource())
    skill = client.get("/skill.md").text
    assert skill.startswith("---\nname: plek\n")
    assert "  openclaw:\n" in skill
    assert "primaryEnv: PLEK_TOKEN" in skill
    assert "homepage: https://plek.test" in skill


def test_clawhub_skill_copy_is_current():
    """skills/plek/SKILL.md is what gets published to ClawHub. Re-run scripts/export_skill.py after editing skill.md."""
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parent.parent / "scripts" / "export_skill.py"
    spec = importlib.util.spec_from_file_location("export_skill", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    assert module.OUT.read_text() == module.render()


def test_install_script_adds_the_openclaw_skill(engine):
    client, _ = make_client(engine, FakeSource())
    script = client.get("/install.sh").text
    assert '"$HOME/.openclaw/skills/plek/SKILL.md"' in script
    assert "https://plek.test/skill.md" in script
