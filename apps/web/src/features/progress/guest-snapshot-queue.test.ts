import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  bindGuestSnapshotIdentity,
  queueGuestSnapshotSync,
  resetGuestSnapshotQueueForTests,
} from './guest-snapshot-queue'
import { defaultGuestProgress, writeGuestProgress } from './local-progress'

/**
 * OPS-106 snapshot-retry counterexamples:
 * - two lessons completed back to back, lesson 1's upload delayed:
 *   the final upload carries both, in order, never a stale shrink;
 * - a failed upload retried after a newer completion re-reads the
 *   latest progress instead of the first captured snapshot;
 * - identity switch discards the old guest's pending retry/callback;
 * - every upload names the expected guest owner for server checks.
 */
const GUEST_A = 'guest:11111111-1111-4111-8111-111111111111'
const GUEST_B = 'guest:22222222-2222-4222-8222-222222222222'

function complete(owner: string, ids: string[]) {
  writeGuestProgress(
    { ...defaultGuestProgress, completedCourseIds: ids },
    owner,
  )
}

function sentBodies(fetchImpl: ReturnType<typeof vi.fn>) {
  return fetchImpl.mock.calls.map((call) =>
    JSON.parse(String((call[1] as RequestInit).body)),
  )
}

const okResponse = () => ({ ok: true, json: async () => ({ synced: true }) })

beforeEach(() => {
  window.localStorage.clear()
  resetGuestSnapshotQueueForTests()
})

afterEach(() => {
  resetGuestSnapshotQueueForTests()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('guest snapshot queue (OPS-106)', () => {
  it('two back-to-back completions: delayed first upload re-runs with both lessons', async () => {
    let releaseFirst: (() => void) | undefined
    const fetchImpl = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseFirst = () => resolve(okResponse())
          }),
      )
      .mockResolvedValue(okResponse())
    vi.stubGlobal('fetch', fetchImpl)
    bindGuestSnapshotIdentity(GUEST_A)

    complete(GUEST_A, ['G0-U1-L01'])
    const first = queueGuestSnapshotSync(GUEST_A)
    // Lesson 2 completes while lesson 1's upload is still in flight.
    complete(GUEST_A, ['G0-U1-L01', 'G0-U1-L02'])
    const second = queueGuestSnapshotSync(GUEST_A)
    releaseFirst?.()
    await expect(first).resolves.toBe(true)
    await expect(second).resolves.toBe(true)

    const bodies = sentBodies(fetchImpl)
    expect(bodies).toHaveLength(2)
    expect(bodies[0].progress.completedLessonIds).toEqual(['G0-U1-L01'])
    // Final upload is the union — the delayed first attempt never
    // lands after (and shrinks) the newer snapshot.
    expect(bodies[1].progress.completedLessonIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
    expect(bodies[1].expectedGuestOwner).toBe(GUEST_A)
  })

  it('delayed retry re-reads latest progress, not the first captured snapshot', async () => {
    vi.useFakeTimers()
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(okResponse())
    vi.stubGlobal('fetch', fetchImpl)
    bindGuestSnapshotIdentity(GUEST_A)

    complete(GUEST_A, ['G0-U1-L01'])
    await expect(queueGuestSnapshotSync(GUEST_A)).resolves.toBe(false)
    // Lesson 2 completes before the backoff retry fires; no new
    // trigger is needed for the retry to carry it.
    complete(GUEST_A, ['G0-U1-L01', 'G0-U1-L02'])
    await vi.advanceTimersByTimeAsync(3_000)

    const bodies = sentBodies(fetchImpl)
    expect(bodies).toHaveLength(2)
    expect(bodies[1].progress.completedLessonIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
  })

  it('online event retries immediately with fresh progress', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(okResponse())
    vi.stubGlobal('fetch', fetchImpl)
    bindGuestSnapshotIdentity(GUEST_A)

    complete(GUEST_A, ['G0-U1-L01'])
    await expect(queueGuestSnapshotSync(GUEST_A)).resolves.toBe(false)
    complete(GUEST_A, ['G0-U1-L01', 'G0-U1-L02'])
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2))
    expect(sentBodies(fetchImpl)[1].progress.completedLessonIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
  })

  it('account switch discards the old guest pending retry and stale callbacks', async () => {
    vi.useFakeTimers()
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'))
    vi.stubGlobal('fetch', fetchImpl)
    bindGuestSnapshotIdentity(GUEST_A)

    complete(GUEST_A, ['G0-U1-L01'])
    await expect(queueGuestSnapshotSync(GUEST_A)).resolves.toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    // Identity switches to guest B before A's retry fires.
    bindGuestSnapshotIdentity(GUEST_B)
    await vi.advanceTimersByTimeAsync(120_000)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    // A stale callback naming guest A issues no request at all.
    await expect(queueGuestSnapshotSync(GUEST_A)).resolves.toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('sign-in ends the guest lifecycle: later guest callbacks write nothing', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(okResponse())
    vi.stubGlobal('fetch', fetchImpl)
    bindGuestSnapshotIdentity(GUEST_A)
    complete(GUEST_A, ['G0-U1-L01'])
    await expect(queueGuestSnapshotSync(GUEST_A)).resolves.toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    bindGuestSnapshotIdentity('user:account-123')
    await expect(queueGuestSnapshotSync(GUEST_A)).resolves.toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})
