import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

// @ts-expect-error plain .mjs core without type declarations
import { evaluateReadiness, missingMigrations, parsePsqlLines } from './check-db-readiness-core.mjs'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const manifest = JSON.parse(
  readFileSync(join(scriptDir, '..', 'src', 'lib', 'db-schema-manifest.json'), 'utf8'),
)

const allVersions = manifest.requiredMigrations.map(
  (m: { version: string }) => m.version,
)
const allTables = manifest.requiredTables.map((t: { table: string }) => t.table)

describe('check-db-readiness core (OPS-105)', () => {
  it('is ready only when migrations, tables and RLS all verify', () => {
    expect(
      evaluateReadiness({
        manifest,
        appliedVersions: allVersions,
        presentTables: allTables,
        rlsEnabledTables: manifest.rlsRequiredTables,
        probeFailures: [],
      }),
    ).toEqual({ ready: true, problems: [] })
  })

  it('names the unapplied 011/012 migrations from OPS-104 D1', () => {
    const appliedThrough010 = allVersions.filter(
      (v: string) => v <= '202610100010',
    )
    expect(missingMigrations(manifest, appliedThrough010)).toEqual([
      { version: '202610220011', name: 'child_privacy_rls' },
      { version: '202610280012', name: 'guardian_consents' },
    ])
    const verdict = evaluateReadiness({
      manifest,
      appliedVersions: appliedThrough010,
      presentTables: allTables.filter((t: string) => t !== 'guardian_consents'),
      rlsEnabledTables: [],
      probeFailures: [{ table: 'guardian_consents', code: 'PGRST205' }],
    })
    expect(verdict.ready).toBe(false)
    expect(verdict.problems).toContain('missing-migration: 202610220011_child_privacy_rls')
    expect(verdict.problems).toContain('missing-migration: 202610280012_guardian_consents')
    expect(verdict.problems).toContain('missing-table: guardian_consents')
    expect(verdict.problems).toContain('rls-not-enabled: guardian_consents')
    expect(verdict.problems).toContain('table-probe-failed: guardian_consents (PGRST205)')
  })

  it('fails closed when migration history or RLS cannot be verified', () => {
    const verdict = evaluateReadiness({
      manifest,
      appliedVersions: null,
      presentTables: allTables,
      rlsEnabledTables: null,
      probeFailures: [],
    })
    expect(verdict.ready).toBe(false)
    expect(verdict.problems.some((p: string) => p.startsWith('migration-version-unverified'))).toBe(true)
    expect(verdict.problems.some((p: string) => p.startsWith('rls-unverified'))).toBe(true)
  })

  it('parses psql tuple output', () => {
    expect(parsePsqlLines('202610100010\n202610220011\n\n')).toEqual([
      '202610100010',
      '202610220011',
    ])
    expect(parsePsqlLines('')).toEqual([])
  })
})
