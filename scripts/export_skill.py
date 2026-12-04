"""Write the plek skill for ClawHub (OpenClaw's skill registry) to skills/plek/SKILL.md.

The server serves the same file at /skill.md with its own address filled in.
This copy has the public address, ready to publish:

    python scripts/export_skill.py
    clawhub publish ./skills/plek --slug plek --name "plek" --version 0.1.0 --tags latest

tests/test_agent_docs.py fails if this copy is stale.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src" / "plek" / "agent_docs" / "skill.md"
OUT = ROOT / "skills" / "plek" / "SKILL.md"
PUBLIC_URL = "https://plek.to"


def render() -> str:
    return SOURCE.read_text().replace("{PUBLIC_URL}", PUBLIC_URL)


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(render())
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
