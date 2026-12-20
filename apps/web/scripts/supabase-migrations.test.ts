import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const migrationsDir = join(scriptDir, '..', 'supabase', 'migrations')

describe('supabase migrations', () => {
  it('uses unique numeric versions before the first underscore', async () => {
    const entries = (await readdir(migrationsDir))
      .filter((entry) => entry.endsWith('.sql'))
      .sort()

    const versions = entries.map((entry) => {
      const match = entry.match(/^(\d+)_/)

      expect(match, `${entry} must start with a numeric version prefix`).toBeTruthy()

      return match![1]
    })

    expect(new Set(versions).size).toBe(versions.length)
  })

  // OPS-105: the readiness manifest must track the migration files
  // exactly, so a new migration cannot ship without the deploy gate
  // learning about it (OPS-104 D1 was a build ahead of its DB).
  it('readiness manifest matches the migration files on disk', async () => {
    const entries = (await readdir(migrationsDir))
      .filter((entry) => entry.endsWith('.sql'))
      .sort()
    const manifest = JSON.parse(
      await readFile(
        join(scriptDir, '..', 'src', 'lib', 'db-schema-manifest.json'),
        'utf8',
      ),
    ) as {
      requiredMigrations: { version: string; name: string }[]
      requiredTables: { table: string }[]
      rlsRequiredTables: string[]
    }
    expect(
      manifest.requiredMigrations.map((m) => `${m.version}_${m.name}.sql`),
    ).toEqual(entries)
    // Every table a migration creates is required, and RLS-required.
    const created = new Set<string>()
    for (const entry of entries) {
      const sql = await readFile(join(migrationsDir, entry), 'utf8')
      for (const match of sql.matchAll(
        /create table (?:if not exists )?(?:public\.)?(\w+)/gi,
      )) {
        created.add(match[1])
      }
    }
    expect(new Set(manifest.requiredTables.map((t) => t.table))).toEqual(created)
    expect(new Set(manifest.rlsRequiredTables)).toEqual(created)
  })
})
