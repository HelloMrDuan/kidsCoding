import { describe, expect, it, vi } from 'vitest'

import {
  checkDbReadiness,
  LATEST_REQUIRED_MIGRATION,
  REQUIRED_MIGRATIONS,
  REQUIRED_TABLES,
  type ReadinessProbeClient,
} from './db-readiness'

function clientWith(failing: Record<string, string>): ReadinessProbeClient {
  return {
    from: (table: string) => ({
      select: vi.fn(async () =>
        failing[table]
          ? { error: { code: failing[table], message: 'missing' } }
          : { error: null },
      ),
    }),
  }
}

describe('checkDbReadiness (OPS-105)', () => {
  it('requires migrations through guest_snapshot_atomic_merge and guardian_consents table', () => {
    expect(LATEST_REQUIRED_MIGRATION).toEqual({
      version: '202610290013',
      name: 'guest_snapshot_atomic_merge',
    })
    expect(REQUIRED_MIGRATIONS.map((m) => m.version)).toContain('202610220011')
    const guardian = REQUIRED_TABLES.find((t) => t.table === 'guardian_consents')
    expect(guardian?.columns).toEqual(['user_id', 'scope', 'granted_at', 'created_at'])
  })

  it('is ready only when every required table probes clean', async () => {
    const result = await checkDbReadiness(clientWith({}))
    expect(result).toEqual({ ready: true, tablesChecked: REQUIRED_TABLES.length })
  })

  it('fails closed naming the missing guardian_consents table (OPS-104 D1)', async () => {
    const result = await checkDbReadiness(
      clientWith({ guardian_consents: 'PGRST205' }),
    )
    expect(result.ready).toBe(false)
    if (!result.ready) {
      expect(result.failures).toEqual([
        { table: 'guardian_consents', code: 'PGRST205' },
      ])
    }
  })

  it('fails closed when a probe throws', async () => {
    const client: ReadinessProbeClient = {
      from: () => ({
        select: async () => {
          throw new Error('network down')
        },
      }),
    }
    const result = await checkDbReadiness(client, [
      { table: 'guardian_consents', columns: ['user_id'] },
    ])
    expect(result).toEqual({
      ready: false,
      tablesChecked: 1,
      failures: [{ table: 'guardian_consents', code: 'probe-threw' }],
    })
  })
})
