import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hasSupabaseEnv: vi.fn(),
  createServerSupabaseClient: vi.fn(),
}))

vi.mock('@/lib/env', () => ({ hasSupabaseEnv: mocks.hasSupabaseEnv }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: mocks.createServerSupabaseClient }))

import { GET, POST } from './route'

describe('guardian consent API', () => {
  const getUser = vi.fn()
  const eq = vi.fn()
  const inFilter = vi.fn()
  const upsert = vi.fn()
  const select = vi.fn()
  const from = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasSupabaseEnv.mockReturnValue(true)
    getUser.mockResolvedValue({ data: { user: { id: 'account-123' } }, error: null })
    inFilter.mockResolvedValue({ data: [], error: null })
    eq.mockReturnValue({ eq, in: inFilter })
    select.mockReturnValue({ eq })
    upsert.mockResolvedValue({ error: null })
    from.mockReturnValue({ select, upsert })
    mocks.createServerSupabaseClient.mockResolvedValue({ auth: { getUser }, from })
  })

  it('fails closed when Supabase is unavailable', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    expect((await GET()).status).toBe(503)
    expect((await POST(new Request('http://localhost/api/guardian-consent', { method: 'POST', body: '{}' }))).status).toBe(503)
    expect(from).not.toHaveBeenCalled()
  })

  it('rejects unauthenticated status reads and grants', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null })
    expect((await GET()).status).toBe(401)
    expect((await POST(new Request('http://localhost/api/guardian-consent', { method: 'POST', body: '{}' }))).status).toBe(401)
    expect(from).not.toHaveBeenCalled()
  })

  it('reports ungranted when no consent row exists', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    expect(from).toHaveBeenCalledWith('guardian_consents')
    expect(select).toHaveBeenCalledWith('scope,granted_at')
    expect(eq).toHaveBeenCalledWith('user_id', 'account-123')
    expect(inFilter).toHaveBeenCalledWith('scope', ['cloud-drafts', 'cloud-progress'])
    await expect(response.json()).resolves.toEqual({
      granted: false, grantedAt: null, progressGranted: false, progressGrantedAt: null,
    })
  })

  it('reports granted with the stored timestamp when a row exists', async () => {
    inFilter.mockResolvedValueOnce({ data: [{ scope: 'cloud-drafts', granted_at: '2026-10-28T00:00:00Z' }], error: null })
    const response = await GET()
    expect(response.status).toBe(200)
    // Legacy works-only grant: progress sync is NOT silently widened.
    await expect(response.json()).resolves.toEqual({
      granted: true, grantedAt: '2026-10-28T00:00:00Z',
      progressGranted: false, progressGrantedAt: null,
    })
  })

  it('reports progress consent separately when both scopes exist', async () => {
    inFilter.mockResolvedValueOnce({ data: [
      { scope: 'cloud-drafts', granted_at: '2026-10-28T00:00:00Z' },
      { scope: 'cloud-progress', granted_at: '2026-12-19T00:00:00Z' },
    ], error: null })
    const response = await GET()
    await expect(response.json()).resolves.toEqual({
      granted: true, grantedAt: '2026-10-28T00:00:00Z',
      progressGranted: true, progressGrantedAt: '2026-12-19T00:00:00Z',
    })
  })

  it('reports storage failure on status read instead of ungranted', async () => {
    inFilter.mockResolvedValueOnce({ data: null, error: { message: 'db-down' } })
    const response = await GET()
    expect(response.status).toBe(503)
    expect((await response.json()).error).toBe('cloud-draft-storage-unavailable')
  })

  // 反例 2: legacy empty POST (scope version 1, works-only UI text)
  // grants cloud-drafts only and must never widen to cloud-progress.
  it('legacy empty POST grants works only, never progress', async () => {
    const response = await POST(new Request('http://localhost/api/guardian-consent', {
      method: 'POST', body: '{}',
    }))
    expect(response.status).toBe(200)
    expect(upsert).toHaveBeenCalledWith(
      [{ user_id: 'account-123', scope: 'cloud-drafts', granted_at: expect.any(String) }],
      { onConflict: 'user_id,scope' },
    )
    await expect(response.json()).resolves.toEqual({
      granted: true, grantedAt: expect.any(String),
      progressGranted: false, progressGrantedAt: null,
      owner: 'user:account-123', consentScopeVersion: 1,
    })
  })

  it('legacy POST preserves an existing progress grant without re-granting it', async () => {
    inFilter.mockResolvedValueOnce({ data: [
      { scope: 'cloud-drafts', granted_at: '2026-12-19T00:00:00Z' },
      { scope: 'cloud-progress', granted_at: '2026-12-18T00:00:00Z' },
    ], error: null })
    const response = await POST(new Request('http://localhost/api/guardian-consent', {
      method: 'POST', body: JSON.stringify({ userId: 'other-user', scope: 'everything' }),
    }))
    expect(response.status).toBe(200)
    const saved = upsert.mock.calls[0][0]
    expect(saved.map((row: { scope: string }) => row.scope)).toEqual(['cloud-drafts'])
    expect(saved[0].user_id).toBe('account-123')
    await expect(response.json()).resolves.toMatchObject({
      progressGranted: true, progressGrantedAt: '2026-12-18T00:00:00Z',
    })
  })

  // 反例 2: version-2 widening requires expected owner matching the
  // real session; stale page / account switch is rejected, nothing granted.
  it('version-2 widening requires matching expected owner', async () => {
    const post = (body: unknown) => POST(new Request('http://localhost/api/guardian-consent', {
      method: 'POST', body: JSON.stringify(body),
    }))
    expect((await post({ consentScopeVersion: 2 })).status).toBe(400)
    const mismatch = await post({ consentScopeVersion: 2, expectedOwner: 'user:other-user' })
    expect(mismatch.status).toBe(409)
    expect((await mismatch.json()).error).toBe('identity-mismatch')
    expect((await post({ consentScopeVersion: 3, expectedOwner: 'user:account-123' })).status).toBe(400)
    expect(upsert).not.toHaveBeenCalled()
  })

  it('version-2 grant with matching owner records both server-fixed scopes', async () => {
    const response = await POST(new Request('http://localhost/api/guardian-consent', {
      method: 'POST',
      body: JSON.stringify({ consentScopeVersion: 2, expectedOwner: 'user:account-123', scope: 'everything' }),
    }))
    expect(response.status).toBe(200)
    expect(upsert).toHaveBeenCalledWith(
      [
        { user_id: 'account-123', scope: 'cloud-drafts', granted_at: expect.any(String) },
        { user_id: 'account-123', scope: 'cloud-progress', granted_at: expect.any(String) },
      ],
      { onConflict: 'user_id,scope' },
    )
    await expect(response.json()).resolves.toEqual({
      granted: true, grantedAt: expect.any(String),
      progressGranted: true, progressGrantedAt: expect.any(String),
      owner: 'user:account-123', consentScopeVersion: 2,
    })
  })

  it('rejects cross-origin grants and reports storage failure', async () => {
    expect((await POST(new Request('http://localhost/api/guardian-consent', {
      method: 'POST', headers: { Origin: 'https://evil.invalid' }, body: '{}',
    }))).status).toBe(403)
    expect(upsert).not.toHaveBeenCalled()
    upsert.mockResolvedValueOnce({ error: { message: 'db-down' } })
    expect((await POST(new Request('http://localhost/api/guardian-consent', { method: 'POST', body: '{}' }))).status).toBe(503)
  })

  // OPS-105: behind the proxy the internal host is 0.0.0.0:3000; the
  // browser Origin is the public domain from NEXT_PUBLIC_APP_URL.
  it('accepts the public origin, rejects forged forwarding headers and identity mismatch', async () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL
    process.env.NEXT_PUBLIC_APP_URL = 'https://3000-example.instabox.tech'
    try {
      const ok = await POST(new Request('http://0.0.0.0:3000/api/guardian-consent', {
        method: 'POST',
        headers: { Origin: 'https://3000-example.instabox.tech', 'Sec-Fetch-Site': 'same-origin' },
        body: JSON.stringify({ consentScopeVersion: 2, expectedOwner: 'user:account-123' }),
      }))
      expect(ok.status).toBe(200)
      const forged = await POST(new Request('http://0.0.0.0:3000/api/guardian-consent', {
        method: 'POST',
        headers: {
          Origin: 'https://evil.invalid',
          Host: '3000-example.instabox.tech',
          'X-Forwarded-Host': '3000-example.instabox.tech',
          'X-Forwarded-Proto': 'https',
        },
        body: '{}',
      }))
      expect(forged.status).toBe(403)
      expect((await forged.json()).error).toBe('cross-origin-request')
      const crossSite = await POST(new Request('http://0.0.0.0:3000/api/guardian-consent', {
        method: 'POST',
        headers: { Origin: 'https://3000-example.instabox.tech', 'Sec-Fetch-Site': 'cross-site' },
        body: '{}',
      }))
      expect(crossSite.status).toBe(403)
      expect((await crossSite.json()).error).toBe('cross-site-request')
      // Identity mismatch is still rejected after the origin passes.
      const mismatch = await POST(new Request('http://0.0.0.0:3000/api/guardian-consent', {
        method: 'POST',
        headers: { Origin: 'https://3000-example.instabox.tech' },
        body: JSON.stringify({ consentScopeVersion: 2, expectedOwner: 'user:other-user' }),
      }))
      expect(mismatch.status).toBe(409)
      expect((await mismatch.json()).error).toBe('identity-mismatch')
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL
      else process.env.NEXT_PUBLIC_APP_URL = prev
    }
  })
})
