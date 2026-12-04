"""Write the plek skill for ClawHub (OpenClaw's skill registry) to skills/plek/SKILL.md."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src" / "plek" / "agent_docs" / "skill.md"
OUT = ROOT / "skills" / "plek" / "SKILL.md"
PUBLIC_URL = "https://useplek.com"


def render() -> str:
    return SOURCE.read_text().replace("{PUBLIC_URL}", PUBLIC_URL)


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(render())
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
