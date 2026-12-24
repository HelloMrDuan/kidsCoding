import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hasSupabaseEnv: vi.fn(),
  createAdminClient: vi.fn(),
  cookieGet: vi.fn(),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: mocks.cookieGet }),
}))
vi.mock('@/lib/env', () => ({ hasSupabaseEnv: mocks.hasSupabaseEnv }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }))

import { GUEST_PAYLOAD_MAX_BYTES } from '@/features/progress/guest-snapshot-payload'

import { POST } from './route'

const from = vi.fn()
const rpc = vi.fn()

// OPS-107: in-memory stand-in for the merge_guest_snapshot RPC
// (migration 202610290013). Each call applies the union merge as one
// atomic step after an async tick, mirroring the database row lock:
// concurrent calls serialize on the merge, never on a stale read.
type StoredSnapshot = {
  onboarding: { ageBand: string | null; recommendedLevel: string | null }
  progress: {
    completedLessonIds: string[]
    badgeIds: string[]
    cardIds: string[]
    projectSnapshots: Array<{ lessonId: string; updatedAt: string; blocks: unknown[] }>
  }
}
const store = new Map<string, StoredSnapshot>()
let rpcError: { message: string } | null = null

async function fakeMergeGuestSnapshot(
  _name: string,
  args: {
    p_guest_id: string
    p_onboarding: StoredSnapshot['onboarding']
    p_progress: StoredSnapshot['progress']
  },
) {
  await new Promise((resolve) => setTimeout(resolve, 5))
  if (rpcError) return { error: rpcError }
  const stored = store.get(args.p_guest_id)
  const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
  const snapshots = new Map<string, StoredSnapshot['progress']['projectSnapshots'][number]>()
  for (const snap of [
    ...(stored?.progress.projectSnapshots ?? []),
    ...args.p_progress.projectSnapshots,
  ]) {
    const existing = snapshots.get(snap.lessonId)
    if (!existing || existing.updatedAt < snap.updatedAt) snapshots.set(snap.lessonId, snap)
  }
  store.set(args.p_guest_id, {
    onboarding: {
      ageBand: args.p_onboarding.ageBand ?? stored?.onboarding.ageBand ?? null,
      recommendedLevel:
        args.p_onboarding.recommendedLevel ?? stored?.onboarding.recommendedLevel ?? null,
    },
    progress: {
      completedLessonIds: union(
        stored?.progress.completedLessonIds,
        args.p_progress.completedLessonIds,
      ),
      badgeIds: union(stored?.progress.badgeIds, args.p_progress.badgeIds),
      cardIds: union(stored?.progress.cardIds, args.p_progress.cardIds),
      projectSnapshots: [...snapshots.values()],
    },
  })
  return { error: null }
}

function post(body: unknown, headers: Record<string, string> = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body)
  return POST(
    new Request('http://localhost/api/guest', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: raw,
    }),
  )
}

const VALID = {
  onboarding: {
    ageBand: 'age_6_8',
    recommendedLevel: 'starter',
    answers: [{ questionId: 'q1', optionId: 'a', score: 2 }],
    childName: '小明',
  },
  progress: {
    completedLessonIds: ['lesson-01-forest-hello', 'lesson-01-forest-hello'],
    currentLessonId: 'lesson-02-forest-greeting',
    stars: 3,
    badgeIds: ['lesson-lesson-01-forest-hello'],
    cardIds: ['theme-forest-fox'],
    streakDays: 1,
    completedProjectIds: [],
    note: 'free text',
    projectSnapshots: [
      {
        lessonId: 'lesson-03-forest-story',
        updatedAt: '2026-10-22T00:00:00.000Z',
        blocks: [
          { type: 'when_start', extra: 'x' },
          { type: 'say_line', line: 'hello' },
          { type: 'say_line', line: '我叫小明' },
        ],
        title: 'my story',
      },
    ],
  },
}

beforeEach(() => {
  vi.clearAllMocks()
  store.clear()
  rpcError = null
  mocks.hasSupabaseEnv.mockReturnValue(true)
  mocks.cookieGet.mockReturnValue(undefined)
  rpc.mockImplementation(fakeMergeGuestSnapshot)
  mocks.createAdminClient.mockReturnValue({ from, rpc })
})

describe('POST /api/guest (TQ-013)', () => {
  it('stores only whitelisted fields: no answers, names, stars or free text; keeps preset line ids', async () => {
    const response = await post(VALID)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ synced: true })
    // OPS-107: one atomic RPC, no application-side read-merge-upsert.
    expect(from).not.toHaveBeenCalled()
    expect(rpc).toHaveBeenCalledWith('merge_guest_snapshot', expect.anything())
    const row = store.get(rpc.mock.calls[0][1].p_guest_id)!
    expect(row.onboarding).toEqual({ ageBand: 'age_6_8', recommendedLevel: 'starter' })
    expect(row.progress).toEqual({
      completedLessonIds: ['lesson-01-forest-hello'],
      badgeIds: ['lesson-lesson-01-forest-hello'],
      cardIds: ['theme-forest-fox'],
      projectSnapshots: [
        {
          lessonId: 'lesson-03-forest-story',
          updatedAt: '2026-10-22T00:00:00.000Z',
          // say_line with a non-id line (typed text) is dropped entirely.
          blocks: [{ type: 'when_start' }, { type: 'say_line', line: 'hello' }],
        },
      ],
    })
    expect(JSON.stringify(row)).not.toMatch(/answers|小明|free text|stars|streak/)
  })

  it('rejects an oversize body with 413 before touching the database', async () => {
    const big = { ...VALID, padding: 'x'.repeat(GUEST_PAYLOAD_MAX_BYTES) }
    expect((await post(big)).status).toBe(413)
    expect(
      (await post(VALID, { 'content-length': String(GUEST_PAYLOAD_MAX_BYTES + 1) })).status,
    ).toBe(413)
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each([
    ['not json', '{oops'],
    ['missing progress', { onboarding: {} }],
    ['bad age band', { ...VALID, onboarding: { ageBand: 'adult' } }],
    ['ids not array', { ...VALID, progress: { completedLessonIds: 'lesson-01' } }],
    ['non-string id', { ...VALID, progress: { cardIds: [42] } }],
    ['free text as id', { ...VALID, progress: { badgeIds: ['我的名字是小明'] } }],
    ['bad snapshot time', { ...VALID, progress: { projectSnapshots: [{ lessonId: 'l1', updatedAt: 'yesterday', blocks: [] }] } }],
    ['blocks not array', { ...VALID, progress: { projectSnapshots: [{ lessonId: 'l1', updatedAt: '2026-10-22T00:00:00.000Z', blocks: {} }] } }],
  ])('rejects invalid types with 400: %s', async (_name, body) => {
    expect((await post(body)).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('reports synced:false without a cloud backend and never claims success on a DB error', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    const local = await post(VALID)
    expect(local.status).toBe(200)
    expect(await local.json()).toMatchObject({ synced: false })

    mocks.hasSupabaseEnv.mockReturnValue(true)
    rpcError = { message: 'rls' }
    expect((await post(VALID)).status).toBe(502)
  })

  // OPS-106: expected guest owner must match the cookie; a stale
  // callback after an identity switch writes nothing.
  it('rejects expectedGuestOwner mismatch with 409 and writes nothing', async () => {
    mocks.cookieGet.mockReturnValue({ value: 'guest-b' })
    const response = await post({ ...VALID, expectedGuestOwner: 'guest:guest-a' })
    expect(response.status).toBe(409)
    expect(rpc).not.toHaveBeenCalled()

    mocks.cookieGet.mockReturnValue(undefined)
    const noCookie = await post({ ...VALID, expectedGuestOwner: 'guest:guest-a' })
    expect(noCookie.status).toBe(409)
    expect(rpc).not.toHaveBeenCalled()
  })

  // OPS-106/107: an out-of-order / delayed upload union-merges with
  // the stored snapshot instead of shrinking the completed set.
  it('union-merges with the stored snapshot so completions never shrink', async () => {
    mocks.cookieGet.mockReturnValue({ value: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    store.set('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', {
      onboarding: { ageBand: 'age_9_12', recommendedLevel: 'foundation' },
      progress: {
        completedLessonIds: ['G0-U1-L01', 'G0-U1-L02'],
        badgeIds: ['badge-old'],
        cardIds: [],
        projectSnapshots: [],
      },
    })
    const stale = {
      onboarding: { ageBand: null, recommendedLevel: null },
      progress: { completedLessonIds: ['G0-U1-L01'], badgeIds: [], cardIds: ['card-new'], projectSnapshots: [] },
      expectedGuestOwner: 'guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    }
    expect((await post(stale)).status).toBe(200)
    const row = store.get('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')!
    expect(row.progress.completedLessonIds).toEqual(['G0-U1-L01', 'G0-U1-L02'])
    expect(row.progress.badgeIds).toEqual(['badge-old'])
    expect(row.progress.cardIds).toEqual(['card-new'])
    expect(row.onboarding).toEqual({ ageBand: 'age_9_12', recommendedLevel: 'foundation' })
  })

  // OPS-107 counterexample: two concurrent same-guest requests each
  // submitting a different lesson must both survive. The old
  // read-merge-upsert lost one while returning HTTP 200 for both.
  it('keeps both lessons from two concurrent uploads for the same guest', async () => {
    mocks.cookieGet.mockReturnValue({ value: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    const upload = (lessonId: string) => ({
      onboarding: { ageBand: null, recommendedLevel: null },
      progress: {
        completedLessonIds: [lessonId],
        badgeIds: [`badge-${lessonId}`],
        cardIds: [],
        projectSnapshots: [],
      },
      expectedGuestOwner: 'guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    })
    const [first, second] = await Promise.all([
      post(upload('G0-U1-L01')),
      post(upload('G0-U1-L02')),
    ])
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    const row = store.get('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')!
    expect([...row.progress.completedLessonIds].sort()).toEqual(['G0-U1-L01', 'G0-U1-L02'])
    expect([...row.progress.badgeIds].sort()).toEqual(['badge-G0-U1-L01', 'badge-G0-U1-L02'])
  })

  // OPS-107: a database failure must not fall back to writing an
  // empty/stale snapshot over stored progress.
  it('does not overwrite stored progress when the merge RPC fails', async () => {
    mocks.cookieGet.mockReturnValue({ value: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    store.set('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', {
      onboarding: { ageBand: 'age_9_12', recommendedLevel: 'foundation' },
      progress: {
        completedLessonIds: ['G0-U1-L01', 'G0-U1-L02'],
        badgeIds: [],
        cardIds: [],
        projectSnapshots: [],
      },
    })
    rpcError = { message: 'connection reset' }
    const stale = {
      onboarding: { ageBand: null, recommendedLevel: null },
      progress: { completedLessonIds: ['G0-U1-L01'], badgeIds: [], cardIds: [], projectSnapshots: [] },
      expectedGuestOwner: 'guest:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    }
    expect((await post(stale)).status).toBe(502)
    expect(store.get('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')!.progress.completedLessonIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
  })

  it('reuses the existing guest cookie and only sets it for new guests', async () => {
    mocks.cookieGet.mockReturnValue({ value: '11111111-1111-4111-8111-111111111111' })
    const response = await post(VALID)
    expect(rpc.mock.calls[0][1].p_guest_id).toBe('11111111-1111-4111-8111-111111111111')
    expect(response.headers.get('set-cookie')).toBeNull()
  })
})
