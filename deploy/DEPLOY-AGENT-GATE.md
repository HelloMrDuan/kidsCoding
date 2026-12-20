# deploy-agent DB promote gate (OPS-105)

Problem (OPS-104 D1): machine deploy-agent promoted new web images
while DB was 2 migrations behind; consent/sync 503'd silently.

## Contract
Before switching running web container to a new image, agent MUST run
`deploy/promote-gate.sh` with `DATABASE_URL` = target DB (read-only).
- exit 0: DB migrations/tables/columns/RLS all verified vs
  `apps/web/src/lib/db-schema-manifest.json`; promotion may proceed.
- exit non-zero: keep current running version, do NOT promote, log
  `WAITING_DB` in deploys.log, retry next cycle (image stays staged).
No DATABASE_URL = blocked (fail-closed), never guess.

## Machine-side wiring (one-time, needs authorization; not done here)
1. Copy repo `deploy/promote-gate.sh` + `apps/web/scripts/check-db-readiness*.mjs`
   + `apps/web/src/lib/db-schema-manifest.json` to agent host (or run from
   checked-out target SHA so manifest matches candidate image).
2. In agent promote step, insert before container switch:
   `DATABASE_URL=<target> KC_GATE_LOG=<deploys.log> bash promote-gate.sh || { log WAITING_DB; exit 0; }`
   (exit cycle cleanly, current version keeps serving).
3. Ensure `psql` + `node` on agent host; DATABASE_URL from machine secret
   store, never printed/committed.
4. Verify: point gate at DB missing 011/012 -> WAITING_DB, running SHA
   unchanged in /api/health; after migrations applied -> READY, next
   cycle promotes; /api/health/ready 200 on new version.
5. Rollback of wiring: remove gate call (agent returns to prior behaviour);
   gate itself never mutates DB or containers.

## Migration 011/012 + host switch
Order/backup/RLS/rollback: workspace ops105 fix-a (011 child_privacy_rls
then 012 guardian_consents, pg_dump first, answers deletion irreversible,
forward-fix preferred). Scratch host independent switch: fix-b §3
(backup -> stop old static -> deploy.sh <SHA> -> /health+/version.json
verify -> rollback.sh). Neither executed without explicit authorization.
