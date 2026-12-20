import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  cookieGet: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn(),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: mocks.cookieGet }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ from: mocks.from }),
}))

import { POST } from './route'

/**
 * OPS-106: repeat binding is idempotent and never downgrades stars;
 * a named expected guest owner must match the guest cookie.
 */
const upserts: Record<string, unknown[]> = {}
let existingStars: Array<{ lesson_id: string; stars: number }> = []

function table(name: string) {
  return {
    select: () => ({
      eq: () => ({
        single: async () => ({
          data: {
            onboarding: { ageBand: 'age_6_8', recommendedLevel: 'starter' },
            progress: {
              completedLessonIds: ['G0-U1-L01', 'G0-U1-L02'],
              badgeIds: [],
              cardIds: [],
              projectSnapshots: [],
            },
          },
        }),
        in: async () => ({ data: existingStars }),
      }),
    }),
    upsert: async (rows: unknown) => {
      ;(upserts[name] ??= []).push(rows)
      return { error: null }
    },
  }
}

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/bind-account', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  for (const key of Object.keys(upserts)) delete upserts[key]
  existingStars = []
  mocks.cookieGet.mockReturnValue({ value: 'guest-a' })
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
  mocks.from.mockImplementation((name: string) => table(name))
})

describe('POST /api/bind-account (OPS-106)', () => {
  it('repeat binding keeps higher existing stars, never downgrades', async () => {
    existingStars = [
      { lesson_id: 'G0-U1-L01', stars: 5 },
      { lesson_id: 'G0-U1-L02', stars: 0 },
    ]
    const first = await post({
      displayName: '小小创作者',
      expectedGuestOwner: 'guest:guest-a',
    })
    expect(first.status).toBe(200)
    expect(upserts.progress_records[0]).toEqual([
      { user_id: 'user-1', lesson_id: 'G0-U1-L01', status: 'completed', stars: 5 },
      { user_id: 'user-1', lesson_id: 'G0-U1-L02', status: 'completed', stars: 3 },
    ])

    // Second bind with the merged values now on the account: same rows.
    existingStars = [
      { lesson_id: 'G0-U1-L01', stars: 5 },
      { lesson_id: 'G0-U1-L02', stars: 3 },
    ]
    const second = await post({
      displayName: '小小创作者',
      expectedGuestOwner: 'guest:guest-a',
    })
    expect(second.status).toBe(200)
    expect(upserts.progress_records[1]).toEqual(upserts.progress_records[0])
  })

  it('rejects expectedGuestOwner mismatch with 409 and merges nothing', async () => {
    const response = await post({
      displayName: '小小创作者',
      expectedGuestOwner: 'guest:someone-else',
    })
    expect(response.status).toBe(409)
    expect(upserts.progress_records).toBeUndefined()
    expect(upserts.child_profiles).toBeUndefined()
  })
})
