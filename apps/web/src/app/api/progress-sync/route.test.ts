import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hasSupabaseEnv: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  createAdminClient: vi.fn(),
}))

vi.mock('@/lib/env', () => ({ hasSupabaseEnv: mocks.hasSupabaseEnv }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: mocks.createServerSupabaseClient }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }))

import { GET, POST } from './route'

type ProgressRow = { user_id: string; lesson_id: string; status: string; stars: number }

/**
 * In-memory stand-in for progress_records + guardian_consents that
 * implements the exact query shapes the route uses, so F-05 upgrade /
 * idempotence / star-preservation semantics are exercised end to end at
 * the route level. This is not a real-database verification: real DB +
 * dual-account browser acceptance runs after merge/deploy (OPS-103).
 */
describe('progress sync API (OPS-103 F-01/F-02/F-05)', () => {
  let sessionUserId: string | null
  let consentScopes: Set<string>
  let rows: ProgressRow[]
  // Simulates another device inserting a row concurrently, landing
  // between this request's insert-missing and conditional upgrade.
  let concurrentInsert: ProgressRow | null
  // Simulates a concurrent writer reverting a row after the upgrade,
  // so read-back verification must catch it.
  let revertAfterUpgrade: string | null

  const OWNER = 'user:account-123'
  const get = (expectedOwner?: string) =>
    GET(new Request(
      `http://localhost/api/progress-sync${expectedOwner === undefined ? '' : `?expectedOwner=${encodeURIComponent(expectedOwner)}`}`,
    ))
  const post = (body: unknown) =>
    POST(new Request('http://localhost/api/progress-sync', {
      method: 'POST',
      body: JSON.stringify(body),
    }))

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasSupabaseEnv.mockReturnValue(true)
    sessionUserId = 'account-123'
    consentScopes = new Set(['cloud-drafts', 'cloud-progress'])
    concurrentInsert = null
    revertAfterUpgrade = null
    rows = [
      { user_id: 'account-123', lesson_id: 'G0-U1-L01', status: 'completed', stars: 3 },
      { user_id: 'account-123', lesson_id: 'G2-U2-L02', status: 'completed', stars: 0 },
      { user_id: 'account-123', lesson_id: 'NOT-OPEN', status: 'completed', stars: 0 },
      { user_id: 'other-user', lesson_id: 'G1-U1-L01', status: 'completed', stars: 3 },
    ]

    mocks.createServerSupabaseClient.mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: { user: sessionUserId ? { id: sessionUserId } : null },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table !== 'guardian_consents') throw new Error(`unexpected table ${table}`)
        const filters: Record<string, string> = {}
        const chain = {
          select: () => chain,
          eq: (column: string, value: string) => {
            filters[column] = value
            return chain
          },
          maybeSingle: async () => ({
            data:
              filters.user_id === sessionUserId && consentScopes.has(filters.scope)
                ? { granted_at: '2026-12-19T00:00:00Z' }
                : null,
            error: null,
          }),
        }
        return chain
      },
    })

    mocks.createAdminClient.mockReturnValue({
      from: (table: string) => {
        if (table !== 'progress_records') throw new Error(`unexpected table ${table}`)
        return {
          select: () => {
            const eqFilters: Record<string, string> = {}
            let inIds: string[] | null = null
            const chain = {
              eq: (column: string, value: string) => {
                eqFilters[column] = value
                return chain
              },
              in: (_column: string, values: string[]) => {
                inIds = values
                return chain
              },
              then: (resolve: (value: { data: ProgressRow[]; error: null }) => void) =>
                resolve({
                  data: rows.filter(
                    (row) =>
                      Object.entries(eqFilters).every(
                        ([column, value]) => row[column as keyof ProgressRow] === value,
                      ) && (inIds === null || inIds.includes(row.lesson_id)),
                  ),
                  error: null,
                }),
            }
            return chain
          },
          upsert: async (newRows: ProgressRow[]) => {
            if (concurrentInsert) {
              rows.push(concurrentInsert)
              concurrentInsert = null
    revertAfterUpgrade = null
            }
            for (const row of newRows) {
              if (!rows.some((r) => r.user_id === row.user_id && r.lesson_id === row.lesson_id)) {
                rows.push({ ...row })
              }
            }
            return { error: null }
          },
          update: (patch: Partial<ProgressRow>) => {
            const eqFilters: Record<string, string> = {}
            const neqFilters: Record<string, string> = {}
            let inIds: string[] | null = null
            const chain = {
              eq: (column: string, value: string) => {
                eqFilters[column] = value
                return chain
              },
              neq: (column: string, value: string) => {
                neqFilters[column] = value
                return chain
              },
              in: (_column: string, values: string[]) => {
                inIds = values
                return chain
              },
              then: (resolve: (value: { error: null }) => void) => {
                for (const row of rows) {
                  if (
                    Object.entries(eqFilters).every(
                      ([column, value]) => row[column as keyof ProgressRow] === value,
                    ) &&
                    Object.entries(neqFilters).every(
                      ([column, value]) => row[column as keyof ProgressRow] !== value,
                    ) &&
                    (inIds === null || inIds.includes(row.lesson_id))
                  ) {
                    Object.assign(row, patch)
                  }
                }
                if (revertAfterUpgrade) {
                  const row = rows.find((r) => r.lesson_id === revertAfterUpgrade)
                  if (row) row.status = 'in_progress'
                  revertAfterUpgrade = null
                }
                resolve({ error: null })
              },
            }
            return chain
          },
        }
      },
    })
  })

  it('rejects unauthenticated reads and writes', async () => {
    sessionUserId = null
    expect((await get(OWNER)).status).toBe(401)
    expect((await post({ expectedOwner: OWNER, completedCourseIds: [] })).status).toBe(401)
    expect(mocks.createAdminClient).not.toHaveBeenCalled()
  })

  // F-01: expected identity is mandatory and must match the session;
  // it is never used as the authorization identity itself.
  it('rejects missing or mismatched expected identity before any read/write', async () => {
    expect((await get()).status).toBe(400)
    expect((await get('user:other-user')).status).toBe(409)
    expect((await post({ completedCourseIds: ['G0-U1-L02'] })).status).toBe(400)
    const mismatch = await post({ expectedOwner: 'user:other-user', completedCourseIds: ['G0-U1-L02'] })
    expect(mismatch.status).toBe(409)
    expect((await mismatch.json()).error).toBe('identity-mismatch')
    expect(mocks.createAdminClient).not.toHaveBeenCalled()
    expect(rows.some((row) => row.lesson_id === 'G0-U1-L02')).toBe(false)
  })

  // F-01: a request started under A landing after the session switched
  // to B (or signed out) writes nothing under B.
  it('A-started request after switch to B writes nothing under B', async () => {
    sessionUserId = 'account-999'
    consentScopes = new Set(['cloud-progress'])
    const response = await post({ expectedOwner: OWNER, completedCourseIds: ['G0-U1-L02'] })
    expect(response.status).toBe(409)
    expect(rows.some((row) => row.user_id === 'account-999')).toBe(false)
    sessionUserId = null
    expect((await post({ expectedOwner: OWNER, completedCourseIds: ['G0-U1-L02'] })).status).toBe(401)
    expect(rows.some((row) => row.lesson_id === 'G0-U1-L02')).toBe(false)
  })

  // F-02: legacy works-only consent does not authorize progress sync.
  it('requires progress-scope consent; works-only grant is not widened', async () => {
    consentScopes = new Set(['cloud-drafts'])
    const response = await get(OWNER)
    expect(response.status).toBe(403)
    expect((await response.json()).error).toBe('guardian-consent-required')
    expect((await post({ expectedOwner: OWNER, completedCourseIds: ['G0-U1-L02'] })).status).toBe(403)
    consentScopes = new Set()
    expect((await get(OWNER)).status).toBe(403)
  })

  it('returns only open-course completions for the session account', async () => {
    const response = await get(OWNER)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      owner: OWNER,
      completedCourseIds: ['G0-U1-L01'],
    })
  })

  it('stores only valid ids under the session account, ignoring body user ids', async () => {
    const response = await post({
      expectedOwner: OWNER,
      userId: 'other-user',
      completedCourseIds: ['G0-U1-L02', 'G2-U2-L02', 'NOPE', 'G0-U1-L02'],
    })
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      owner: OWNER,
      completedCourseIds: ['G0-U1-L02'],
    })
    expect(rows).toContainEqual({
      user_id: 'account-123', lesson_id: 'G0-U1-L02', status: 'completed', stars: 0,
    })
    expect(rows.some((row) => row.user_id === 'other-user' && row.lesson_id === 'G0-U1-L02')).toBe(false)
  })

  // F-05: in_progress upgrades to completed, stars preserved; repeat
  // sync idempotent; completed rows never lowered by a stale device.
  it('upgrades in_progress, preserves stars, and is idempotent', async () => {
    rows.push({ user_id: 'account-123', lesson_id: 'G0-U1-L02', status: 'in_progress', stars: 2 })
    const body = { expectedOwner: OWNER, completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] }
    expect((await post(body)).status).toBe(200)
    expect(rows.find((row) => row.lesson_id === 'G0-U1-L02')).toEqual({
      user_id: 'account-123', lesson_id: 'G0-U1-L02', status: 'completed', stars: 2,
    })
    // Existing completed row keeps its stars.
    expect(rows.find((row) => row.lesson_id === 'G0-U1-L01')?.stars).toBe(3)
    const snapshot = JSON.stringify(rows)
    expect((await post(body)).status).toBe(200)
    expect(JSON.stringify(rows)).toBe(snapshot)
    // Stale device syncing an empty/older set cannot lower anything.
    expect((await post({ expectedOwner: OWNER, completedCourseIds: [] })).status).toBe(200)
    expect(JSON.stringify(rows)).toBe(snapshot)
  })

  it('rejects malformed payloads', async () => {
    const response = await post({ expectedOwner: OWNER, completedCourseIds: 'G0-U1-L01' })
    expect(response.status).toBe(400)
  })
  // 反例 3: another device concurrently inserts in_progress (with
  // stars) for a target lesson. The conditional upgrade must still
  // complete it, preserving stars, before success is reported.
  it('concurrently inserted in_progress is upgraded, stars preserved', async () => {
    concurrentInsert = {
      user_id: 'account-123', lesson_id: 'G0-U1-L02', status: 'in_progress', stars: 2,
    }
    const response = await post({
      expectedOwner: OWNER,
      completedCourseIds: ['G0-U1-L02', 'G0-U1-L03'],
    })
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      owner: OWNER,
      completedCourseIds: ['G0-U1-L02', 'G0-U1-L03'],
    })
    expect(rows.find((row) => row.lesson_id === 'G0-U1-L02')).toEqual({
      user_id: 'account-123', lesson_id: 'G0-U1-L02', status: 'completed', stars: 2,
    })
    expect(rows.find((row) => row.lesson_id === 'G0-U1-L03')?.status).toBe('completed')
  })

  // 反例 3b: if a target row is not actually completed after the
  // write (concurrent writer reverted it), success must not be
  // reported for it — the client retries instead of marking synced.
  it('does not report success for a lesson not actually completed', async () => {
    rows.push({ user_id: 'account-123', lesson_id: 'G0-U1-L02', status: 'in_progress', stars: 1 })
    revertAfterUpgrade = 'G0-U1-L02'
    const response = await post({ expectedOwner: OWNER, completedCourseIds: ['G0-U1-L02'] })
    expect(response.status).toBe(503)
    expect((await response.json()).error).toBe('cloud-progress-write-not-confirmed')
    // Stars/history preserved even in the failure path.
    expect(rows.find((row) => row.lesson_id === 'G0-U1-L02')?.stars).toBe(1)
  })


  // OPS-105: public Origin behind the proxy must pass; forged
  // forwarding headers and identity mismatch must still be rejected.
  it('accepts the public origin and still rejects forged headers / identity mismatch', async () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL
    process.env.NEXT_PUBLIC_APP_URL = 'https://3000-example.instabox.tech'
    const proxied = (headers: Record<string, string>, body: unknown) =>
      POST(new Request('http://0.0.0.0:3000/api/progress-sync', {
        method: 'POST', headers, body: JSON.stringify(body),
      }))
    try {
      const ok = await proxied(
        { Origin: 'https://3000-example.instabox.tech', 'Sec-Fetch-Site': 'same-origin' },
        { expectedOwner: OWNER, completedCourseIds: ['G0-U1-L02'] },
      )
      expect(ok.status).toBe(200)
      const forged = await proxied(
        {
          Origin: 'https://evil.invalid',
          Host: '3000-example.instabox.tech',
          'X-Forwarded-Host': '3000-example.instabox.tech',
          'X-Forwarded-Proto': 'https',
        },
        { expectedOwner: OWNER, completedCourseIds: ['G0-U1-L03'] },
      )
      expect(forged.status).toBe(403)
      expect((await forged.json()).error).toBe('cross-origin-request')
      const crossSite = await proxied(
        { Origin: 'https://3000-example.instabox.tech', 'Sec-Fetch-Site': 'cross-site' },
        { expectedOwner: OWNER, completedCourseIds: ['G0-U1-L03'] },
      )
      expect(crossSite.status).toBe(403)
      expect((await crossSite.json()).error).toBe('cross-site-request')
      const mismatch = await proxied(
        { Origin: 'https://3000-example.instabox.tech' },
        { expectedOwner: 'user:other-user', completedCourseIds: ['G0-U1-L03'] },
      )
      expect(mismatch.status).toBe(409)
      expect((await mismatch.json()).error).toBe('identity-mismatch')
      expect(rows.some((row) => row.lesson_id === 'G0-U1-L03')).toBe(false)
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL
      else process.env.NEXT_PUBLIC_APP_URL = prev
    }
  })
})
