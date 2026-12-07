#!/usr/bin/env bash
set -euo pipefail

# Knit — Lanceur de developpement local en mode watch (delegue a scripts/dev.mjs)

[ -f "$HOME/.cargo/env" ] && source "$HOME/.cargo/env"
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "Erreur: node n'est pas installe ou n'est pas dans le PATH." >&2
  exit 1
fi

MODE="${1:-desktop}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

exec node "$REPO_ROOT/scripts/dev.mjs" --mode "$MODE"
