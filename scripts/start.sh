#!/usr/bin/env bash
set -euo pipefail

timestamp() {
  date '+%Y-%m-%dT%H:%M:%S%z'
}

log() {
  printf '[%s] %s\n' "$(timestamp)" "$*" >&2
}

require_supported_node() {
  if ! node -e '
    const required = [24, 15, 0];
    const actual = process.versions.node.split(".").map(Number);
    for (let i = 0; i < required.length; i += 1) {
      if ((actual[i] || 0) > required[i]) process.exit(0);
      if ((actual[i] || 0) < required[i]) process.exit(1);
    }
  '; then
    log "Node.js >=24.15.0 is required; current version is $(node --version 2>/dev/null || printf unknown)."
    exit 1
  fi
}

timestamp_stderr() {
  local line
  while IFS= read -r line || [ -n "$line" ]; do
    printf '[%s] %s\n' "$(timestamp)" "$line" >&2
  done
}

require_supported_node

# Resolve the checkout independently of the caller's working directory.
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd -- "${SCRIPT_DIR}/.."

foreground=false
if [ "${1:-}" = "--foreground" ]; then
  foreground=true
  shift
fi
# Validation should finish synchronously and preserve its exit status.
for arg in "$@"; do
  if [ "$arg" = "--dry-run" ]; then
    foreground=true
  fi
done

if [ "$foreground" = false ]; then
  if ! command -v tmux >/dev/null 2>&1; then
    log "tmux is required for background startup. Install tmux or use: bash scripts/start.sh --foreground"
    exit 1
  fi
  if tmux has-session -t '=lark' 2>/dev/null; then
    log "tmux session 'lark' already exists. View it with: tmux attach -t lark"
    exit 0
  fi
  # Multiple command arguments avoid shell interpolation of paths and options.
  tmux new-session -d -s lark -c "$PWD" bash "${SCRIPT_DIR}/start.sh" --foreground "$@" >&2
  log "Created background tmux session 'lark'. Check startup output with: tmux attach -t lark"
  exit 0
fi

# Load env
ENV_FILE="${HOME}/.codex/channels/lark/.env"
if [ -f "$ENV_FILE" ]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

log "Starting codex-lark-plugin MCP server..."
log "  App ID: ${LARK_APP_ID:-<not set>}"

exec 3>&1
set +e
npm run --silent start -- "$@" 2>&1 1>&3 | timestamp_stderr
status=${PIPESTATUS[0]}
set -e
exec 3>&-
exit "$status"
