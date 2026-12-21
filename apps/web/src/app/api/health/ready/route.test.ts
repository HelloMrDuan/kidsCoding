import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hasServiceRoleEnv: vi.fn(),
  createAdminClient: vi.fn(),
}))

vi.mock('@/lib/env', () => ({ hasServiceRoleEnv: mocks.hasServiceRoleEnv }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }))

import { GET } from './route'

describe('GET /api/health/ready (OPS-105)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasServiceRoleEnv.mockReturnValue(true)
    mocks.createAdminClient.mockReturnValue({
      from: () => ({ select: async () => ({ error: null }) }),
    })
  })

  it('returns ready when every required table exists', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.status).toBe('ready')
    expect(body.requiredMigration).toBe('202610290013_guest_snapshot_atomic_merge')
    expect(body.tablesChecked).toBeGreaterThan(0)
  })

  it('fails closed with 503 naming missing tables', async () => {
    mocks.createAdminClient.mockReturnValue({
      from: (table: string) => ({
        select: async () =>
          table === 'guardian_consents'
            ? { error: { code: 'PGRST205', message: 'missing' } }
            : { error: null },
      }),
    })
    const response = await GET()
    expect(response.status).toBe(503)
    const body = await response.json()
    expect(body).toMatchObject({
      status: 'not-ready',
      error: 'db-schema-missing',
      failures: [{ table: 'guardian_consents', code: 'PGRST205' }],
    })
  })

  it('fails closed when the service role is not configured', async () => {
    mocks.hasServiceRoleEnv.mockReturnValue(false)
    const response = await GET()
    expect(response.status).toBe(503)
    expect((await response.json()).error).toBe('db-not-configured')
    expect(mocks.createAdminClient).not.toHaveBeenCalled()
  })
})
