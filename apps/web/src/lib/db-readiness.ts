import manifest from './db-schema-manifest.json'

/**
 * OPS-105: fail-closed DB schema readiness for this build.
 *
 * OPS-104 defect D1: the prerelease web image was deployed while the
 * Supabase database was still two migrations behind (no
 * `guardian_consents`), so consent/progress sync returned 503 in
 * production-like traffic and nothing flagged it at deploy time.
 *
 * The required schema lives in db-schema-manifest.json (single source,
 * drift-guarded against supabase/migrations by
 * scripts/supabase-migrations.test.ts). This module probes every
 * required table/column through PostgREST with the service-role client
 * (head request, no row data leaves the DB). Any missing table/column
 * or probe error means NOT ready — never a silent pass.
 *
 * Migration-version history (supabase_migrations.schema_migrations) is
 * not exposed through PostgREST, so version verification is done by
 * scripts/check-db-readiness.mjs against DATABASE_URL before deploy;
 * this probe covers the table/column structure the code depends on.
 */

export type RequiredTable = { table: string; columns: string[] }

export const REQUIRED_MIGRATIONS: { version: string; name: string }[] =
  manifest.requiredMigrations
export const REQUIRED_TABLES: RequiredTable[] = manifest.requiredTables
export const LATEST_REQUIRED_MIGRATION =
  REQUIRED_MIGRATIONS[REQUIRED_MIGRATIONS.length - 1]

export type TableProbeFailure = { table: string; code: string }

export type DbReadinessResult =
  | { ready: true; tablesChecked: number }
  | { ready: false; tablesChecked: number; failures: TableProbeFailure[] }

/** Minimal shape of the service-role client this probe needs. */
export type ReadinessProbeClient = {
  from: (table: string) => {
    select: (
      columns: string,
      options: { head: true; count: 'exact' },
    ) => PromiseLike<{ error: { code?: string; message?: string } | null }>
  }
}

export async function checkDbReadiness(
  client: ReadinessProbeClient,
  requiredTables: RequiredTable[] = REQUIRED_TABLES,
): Promise<DbReadinessResult> {
  const failures: TableProbeFailure[] = []
  for (const { table, columns } of requiredTables) {
    try {
      const { error } = await client
        .from(table)
        .select(columns.join(','), { head: true, count: 'exact' })
      if (error) {
        failures.push({ table, code: error.code ?? 'probe-error' })
      }
    } catch {
      failures.push({ table, code: 'probe-threw' })
    }
  }
  if (failures.length > 0) {
    return { ready: false, tablesChecked: requiredTables.length, failures }
  }
  return { ready: true, tablesChecked: requiredTables.length }
}
