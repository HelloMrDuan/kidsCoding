#!/usr/bin/env node
// OPS-105: pre-deploy DB readiness gate (fail-closed).
//
// Verifies, against the TARGET database, that every migration this
// build requires has actually been applied, every required table and
// probe column exists, and RLS is enabled where the migrations require
// it. OPS-104 D1 shipped because deploys updated only the web image
// while the DB stayed two migrations behind; run this BEFORE promoting
// a build and stop the deploy on a non-zero exit.
//
// Usage (read-only; never prints credentials or row data):
//   DATABASE_URL=postgres://... node scripts/check-db-readiness.mjs
//     Full check via psql: migration versions
//     (supabase_migrations.schema_migrations), tables, RLS state,
//     required columns via information_schema (no REST needed).
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/check-db-readiness.mjs
//     REST table/column probes only. Migration versions and RLS
//     cannot be verified this way, so the verdict stays NOT READY
//     (fail-closed) until DATABASE_URL is provided.
//
// Exit codes: 0 ready, 1 not ready / unverified, 2 usage/config error.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { evaluateReadiness, parsePsqlLines } from './check-db-readiness-core.mjs'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const manifest = JSON.parse(
  readFileSync(join(scriptDir, '..', 'src', 'lib', 'db-schema-manifest.json'), 'utf8'),
)

function psql(databaseUrl, sql) {
  return parsePsqlLines(
    execFileSync('psql', [databaseUrl, '-v', 'ON_ERROR_STOP=1', '-tA', '-c', sql], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  )
}

async function restProbeFailures(baseUrl, serviceRoleKey) {
  const failures = []
  const presentTables = []
  for (const { table, columns } of manifest.requiredTables) {
    const url = `${baseUrl.replace(/\/$/, '')}/rest/v1/${table}?select=${columns.join(',')}&limit=0`
    let response
    try {
      response = await fetch(url, {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      })
    } catch {
      failures.push({ table, code: 'fetch-failed' })
      continue
    }
    if (response.ok) {
      presentTables.push(table)
    } else {
      let code = `http-${response.status}`
      try {
        const body = await response.json()
        if (body && typeof body.code === 'string') code = body.code
      } catch {
        // keep http status code
      }
      failures.push({ table, code })
    }
  }
  return { failures, presentTables }
}

async function main() {
  const databaseUrl = (process.env.DATABASE_URL ?? '').trim()
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim()
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()

  if (!databaseUrl && !(supabaseUrl && serviceRoleKey)) {
    console.error(
      'check-db-readiness: set DATABASE_URL (full check) or NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (REST probes only). Refusing to guess: NOT READY.',
    )
    process.exit(2)
  }

  let appliedVersions = null
  let presentTables = []
  let rlsEnabledTables = null
  let probeFailures = []
  let presentColumns = null

  if (databaseUrl) {
    try {
      appliedVersions = psql(
        databaseUrl,
        'select version from supabase_migrations.schema_migrations order by version',
      )
      presentTables = psql(
        databaseUrl,
        "select tablename from pg_tables where schemaname = 'public' order by tablename",
      )
      presentColumns = psql(
        databaseUrl,
        "select table_name || '.' || column_name from information_schema.columns where table_schema = 'public' order by 1",
      )
      rlsEnabledTables = psql(
        databaseUrl,
        "select tablename from pg_tables where schemaname = 'public' and rowsecurity order by tablename",
      )
    } catch (error) {
      console.error(
        `check-db-readiness: psql check failed (${error.code ?? 'error'}). Is psql installed and DATABASE_URL reachable? NOT READY.`,
      )
      process.exit(1)
    }
  }

  if (supabaseUrl && serviceRoleKey) {
    const rest = await restProbeFailures(supabaseUrl, serviceRoleKey)
    probeFailures = rest.failures
    if (!databaseUrl) {
      presentTables = rest.presentTables
      const failed = new Set(rest.failures.map((f) => f.table))
      presentColumns = manifest.requiredTables
        .filter(({ table }) => !failed.has(table))
        .flatMap(({ table, columns }) => columns.map((c) => `${table}.${c}`))
    }
  }

  const { ready, problems } = evaluateReadiness({
    manifest,
    appliedVersions,
    presentTables,
    rlsEnabledTables,
    probeFailures,
    presentColumns,
  })

  const latest = manifest.requiredMigrations[manifest.requiredMigrations.length - 1]
  if (ready) {
    console.log(
      `check-db-readiness: READY (migrations through ${latest.version}_${latest.name}, ${manifest.requiredTables.length} tables, RLS verified)`,
    )
    process.exit(0)
  }
  console.error(
    `check-db-readiness: NOT READY — do not deploy. Required through ${latest.version}_${latest.name}. Problems:`,
  )
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

await main()
