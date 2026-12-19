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

describe('progress sync API (OPS-103)', () => {
  const getUser = vi.fn()
  const consentMaybeSingle = vi.fn()
  const adminSelectEq2 = vi.fn()
  const adminUpsert = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasSupabaseEnv.mockReturnValue(true)
    getUser.mockResolvedValue({ data: { user: { id: 'account-123' } }, error: null })
    consentMaybeSingle.mockResolvedValue({ data: { granted_at: '2026-12-19T00:00:00Z' }, error: null })
    const consentEq2 = vi.fn().mockReturnValue({ maybeSingle: consentMaybeSingle })
    const consentEq1 = vi.fn().mockReturnValue({ eq: consentEq2 })
    const consentSelect = vi.fn().mockReturnValue({ eq: consentEq1 })
    mocks.createServerSupabaseClient.mockResolvedValue({
      auth: { getUser },
      from: vi.fn().mockReturnValue({ select: consentSelect }),
    })
    adminSelectEq2.mockResolvedValue({
      data: [{ lesson_id: 'G0-U1-L01' }, { lesson_id: 'G2-U2-L02' }, { lesson_id: 'NOT-OPEN' }],
      error: null,
    })
    const adminEq1 = vi.fn().mockReturnValue({ eq: adminSelectEq2 })
    const adminSelect = vi.fn().mockReturnValue({ eq: adminEq1 })
    adminUpsert.mockResolvedValue({ error: null })
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({ select: adminSelect, upsert: adminUpsert }),
    })
  })

  it('rejects unauthenticated reads and writes', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null })
    expect((await GET()).status).toBe(401)
    expect((await POST(new Request('http://localhost/api/progress-sync', { method: 'POST', body: '{}' }))).status).toBe(401)
    expect(mocks.createAdminClient).not.toHaveBeenCalled()
  })

  it('requires guardian consent before syncing', async () => {
    consentMaybeSingle.mockResolvedValue({ data: null, error: null })
    const response = await GET()
    expect(response.status).toBe(403)
    expect((await response.json()).error).toBe('guardian-consent-required')
  })

  it('returns only open-course completions for the session account', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ completedCourseIds: ['G0-U1-L01'] })
  })

  it('stores only valid ids under the session account, ignoring body user ids', async () => {
    const response = await POST(new Request('http://localhost/api/progress-sync', {
      method: 'POST',
      body: JSON.stringify({ userId: 'other-user', completedCourseIds: ['G0-U1-L01', 'G2-U2-L02', 'NOPE', 'G0-U1-L01'] }),
    }))
    expect(response.status).toBe(200)
    expect(adminUpsert).toHaveBeenCalledWith(
      [{ user_id: 'account-123', lesson_id: 'G0-U1-L01', status: 'completed', stars: 0 }],
      { onConflict: 'user_id,lesson_id', ignoreDuplicates: true },
    )
  })

  it('rejects malformed payloads', async () => {
    const response = await POST(new Request('http://localhost/api/progress-sync', {
      method: 'POST',
      body: JSON.stringify({ completedCourseIds: 'G0-U1-L01' }),
    }))
    expect(response.status).toBe(400)
    expect(adminUpsert).not.toHaveBeenCalled()
  })
})
