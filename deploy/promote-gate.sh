#!/usr/bin/env bash
# OPS-105 deploy-agent promote gate. Machine agent MUST call this
# before switching the running web container to a new image.
# Exit 0 = DB ready, promotion may proceed. Non-zero = keep current
# running version, do NOT promote, log WAITING_DB and retry next cycle.
# Required env: DATABASE_URL (target DB, read-only check).
# Optional: KC_READINESS_CMD override (tests), KC_GATE_LOG file.
set -u
log() { echo "$(date -u +%FT%TZ) promote-gate $*"; [ -n "${KC_GATE_LOG:-}" ] && echo "$(date -u +%FT%TZ) promote-gate $*" >> "$KC_GATE_LOG"; }
if [ -z "${DATABASE_URL:-}" ] && [ -z "${KC_READINESS_CMD:-}" ]; then
  log "WAITING_DB DATABASE_URL unset; keeping current version"; exit 1
fi
here="$(cd "$(dirname "$0")" && pwd)"
cmd="${KC_READINESS_CMD:-node $here/../apps/web/scripts/check-db-readiness.mjs}"
if eval "$cmd"; then
  log "READY db check passed; promotion allowed"; exit 0
else
  log "WAITING_DB db check failed; keeping current version, new image NOT promoted"; exit 1
fi
