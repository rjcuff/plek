#!/bin/sh
# Installs the `plek` command-line tool.
#   curl -fsSL {PUBLIC_URL}/install.sh | sh
#
# It uses uv or pipx, which install Python tools in their own isolated
# environment, so nothing touches the system Python.
set -eu

PACKAGE="${PLEK_PACKAGE:-plek}"  # the PyPI package name, once published

if command -v uv >/dev/null 2>&1; then
  uv tool install --force "$PACKAGE"
elif command -v pipx >/dev/null 2>&1; then
  pipx install --force "$PACKAGE"
else
  echo "plek needs uv or pipx to install."
  echo "Install uv first:  curl -LsSf https://astral.sh/uv/install.sh | sh"
  exit 1
fi

# OpenClaw users: also install the plek skill, so OpenClaw knows when to use it.
if [ -d "$HOME/.openclaw" ] && [ ! -f "$HOME/.openclaw/skills/plek/SKILL.md" ]; then
  mkdir -p "$HOME/.openclaw/skills/plek"
  curl -fsSL "{PUBLIC_URL}/skill.md" -o "$HOME/.openclaw/skills/plek/SKILL.md"
  echo "Added the plek skill to OpenClaw."
fi

echo
echo "plek is installed. Next: plek login (no key yet? plek signup you@example.com)"
