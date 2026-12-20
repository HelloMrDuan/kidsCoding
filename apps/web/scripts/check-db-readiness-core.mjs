// OPS-105: pure evaluation core for scripts/check-db-readiness.mjs.
// Kept dependency-free so vitest can cover the fail-closed decisions
// without a database. The manifest (src/lib/db-schema-manifest.json)
// is the single source of required migrations/tables/RLS.

/** Required migrations not present in the applied set (order preserved). */
export function missingMigrations(manifest, appliedVersions) {
  const applied = new Set(appliedVersions.map((v) => String(v).trim()))
  return manifest.requiredMigrations.filter((m) => !applied.has(m.version))
}

/** Required tables not present in the live table set. */
export function missingTables(manifest, presentTables) {
  const present = new Set(presentTables.map((t) => String(t).trim()))
  return manifest.requiredTables
    .map((t) => t.table)
    .filter((table) => !present.has(table))
}

/** Tables that must have RLS enabled but do not (or are absent). */
export function tablesWithoutRls(manifest, rlsEnabledTables) {
  const enabled = new Set(rlsEnabledTables.map((t) => String(t).trim()))
  return manifest.rlsRequiredTables.filter((table) => !enabled.has(table))
}

export function missingColumns(manifest, presentColumns) {
  const present = new Set(presentColumns.map((c) => String(c).trim()))
  const missing = []
  for (const { table, columns } of manifest.requiredTables)
    for (const column of columns)
      if (!present.has(`${table}.${column}`)) missing.push(`${table}.${column}`)
  return missing
}

/**
 * Overall verdict. Fail-closed: anything missing, or migration history
 * that could not be verified at all, is NOT ready.
 *
 * input: {
 *   manifest,
 *   appliedVersions: string[] | null,   // null = unverified
 *   presentTables: string[],
 *   rlsEnabledTables: string[] | null,  // null = unverified
 *   probeFailures: { table, code }[],   // REST column probes
 *   presentColumns: string[] | null,    // 'table.column'; null = unverified
 * }
 */
export function evaluateReadiness(input) {
  const problems = []
  if (input.appliedVersions === null) {
    problems.push(
      'migration-version-unverified: set DATABASE_URL so supabase_migrations.schema_migrations can be checked',
    )
  } else {
    for (const m of missingMigrations(input.manifest, input.appliedVersions)) {
      problems.push(`missing-migration: ${m.version}_${m.name}`)
    }
  }
  for (const table of missingTables(input.manifest, input.presentTables)) {
    problems.push(`missing-table: ${table}`)
  }
  if (input.rlsEnabledTables === null) {
    problems.push(
      'rls-unverified: set DATABASE_URL so row-level-security state can be checked',
    )
  } else {
    for (const table of tablesWithoutRls(input.manifest, input.rlsEnabledTables)) {
      problems.push(`rls-not-enabled: ${table}`)
    }
  }
  if (!input.presentColumns) {
    problems.push('columns-unverified: required columns were not actually checked')
  } else {
    for (const column of missingColumns(input.manifest, input.presentColumns))
      problems.push(`missing-column: ${column}`)
  }
  for (const failure of input.probeFailures ?? []) {
    problems.push(`table-probe-failed: ${failure.table} (${failure.code})`)
  }
  return { ready: problems.length === 0, problems }
}

/** Split `psql -tA` output into trimmed non-empty lines. */
export function parsePsqlLines(stdout) {
  return String(stdout ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}
