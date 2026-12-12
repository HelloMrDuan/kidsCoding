import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { ownerRef, scans } = vi.hoisted(() => ({
  ownerRef: { current: null as string | null },
  // Controllable historical scans: each owner gets a deferred promise the
  // test settles explicitly, so the pre-settle window is observable.
  scans: new Map<string, { promise: Promise<string[]>; resolve: (ids: string[]) => void }>(),
}))
vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => ownerRef.current,
}))
vi.mock('./course-completion', () => ({
  reconcileHistoricalCompletions: (owner: string) => {
    let scan = scans.get(owner)
    if (!scan) {
      let resolve!: (ids: string[]) => void
      const promise = new Promise<string[]>((r) => {
        resolve = r
      })
      scan = { promise, resolve }
      scans.set(owner, scan)
    }
    return scan.promise
  },
}))

const settleScan = async (owner: string) => {
  await act(async () => {
    scans.get(owner)?.resolve([])
  })
}

import {
  GUEST_PROGRESS_STORAGE_KEY,
  defaultGuestProgress,
  type GuestProgress,
} from './local-progress'
import { preclaimLegacyArchives } from '@/features/lessons/legacy-preclaim'

import { useOwnerProgress } from './use-owner-progress'

const progressAt = (lessonId: string): GuestProgress => ({
  ...defaultGuestProgress,
  currentLessonId: lessonId,
  completedLessonIds: [lessonId],
})

beforeEach(() => {
  window.localStorage.clear()
  ownerRef.current = null
})

describe('useOwnerProgress (PR #573 review P1-2)', () => {
  it('fails closed while the owner is unresolved instead of reading the browser-wide record', () => {
    window.localStorage.setItem(
      GUEST_PROGRESS_STORAGE_KEY,
      JSON.stringify(progressAt('lesson-02-forest-greeting')),
    )
    const { result } = renderHook(() => useOwnerProgress())
    expect(result.current.owner).toBeNull()
    expect(result.current.progress).toEqual(defaultGuestProgress)
    // OPS-092: surfaces show a placeholder, not the empty default's zeroes.
    expect(result.current.ready).toBe(false)
  })

  it('reads guest A\'s legacy progress, lets B see nothing, then restores A on the way back', async () => {
    window.localStorage.setItem(
      GUEST_PROGRESS_STORAGE_KEY,
      JSON.stringify(progressAt('lesson-02-forest-greeting')),
    )

    // The mocked identity source hands the owner out directly, bypassing
    // useResolvedDraftOwner, which in production settles the exclusive
    // legacy pre-claim before any owner is handed out. Settle it here so
    // the strict synchronous read can release A's historical envelope.
    await preclaimLegacyArchives('guest:family-a')
    ownerRef.current = 'guest:family-a'
    const { result, rerender } = renderHook(() => useOwnerProgress())
    // OPS-092 HOLD: owner confirmed but the first historical scan has not
    // settled — formal statistics must not render yet.
    expect(result.current.ready).toBe(false)
    await settleScan('guest:family-a')
    expect(result.current.ready).toBe(true)
    expect(result.current.owner).toBe('guest:family-a')
    expect(result.current.progress.completedLessonIds).toEqual(['lesson-02-forest-greeting'])

    // A → B: B has no record of its own and must not inherit A's. B's own
    // first scan has not settled, so B is not ready either.
    ownerRef.current = 'guest:family-b'
    rerender()
    expect(result.current.owner).toBe('guest:family-b')
    expect(result.current.ready).toBe(false)
    expect(result.current.progress).toEqual(defaultGuestProgress)
    await settleScan('guest:family-b')
    expect(result.current.ready).toBe(true)

    // A → B → A: A's record is exactly what A left, and A's settled scan
    // is remembered — no placeholder replay for the same owner.
    ownerRef.current = 'guest:family-a'
    rerender()
    expect(result.current.ready).toBe(true)
    expect(result.current.progress.completedLessonIds).toEqual(['lesson-02-forest-greeting'])
    // The compatibility read never deletes the historical envelope.
    expect(window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY)).not.toBeNull()
  })

  it('treats an unknown identity string as unresolved and reads nothing', () => {
    window.localStorage.setItem(
      GUEST_PROGRESS_STORAGE_KEY,
      JSON.stringify(progressAt('lesson-02-forest-greeting')),
    )
    ownerRef.current = 'someone-else'
    const { result } = renderHook(() => useOwnerProgress())
    expect(result.current.progress).toEqual(defaultGuestProgress)
    expect(result.current.ready).toBe(false)
  })
  it('OPS-092 HOLD: delayed historical scan keeps ready false, then a real zero renders', async () => {
    ownerRef.current = 'guest:delayed-scan'
    const { result, rerender } = renderHook(() => useOwnerProgress())
    expect(result.current.ready).toBe(false)
    // A focus/storage refresh with the same owner must not release or
    // restart the loading state while the scan is still in flight.
    rerender()
    expect(result.current.ready).toBe(false)
    await settleScan('guest:delayed-scan')
    expect(result.current.ready).toBe(true)
    // Settled with no completions: the zero is real now.
    expect(result.current.progress.completedCourseIds ?? []).toEqual([])
    // Same-owner rerenders after settle never replay the placeholder.
    rerender()
    expect(result.current.ready).toBe(true)
  })

  it('OPS-092 HOLD: a stale owner scan settling does not release the new owner', async () => {
    ownerRef.current = 'guest:switch-a'
    const { result, rerender } = renderHook(() => useOwnerProgress())
    expect(result.current.ready).toBe(false)
    // Switch to B before A's scan settles.
    ownerRef.current = 'guest:switch-b'
    rerender()
    expect(result.current.ready).toBe(false)
    // A's late settle must not mark B ready.
    await settleScan('guest:switch-a')
    expect(result.current.owner).toBe('guest:switch-b')
    expect(result.current.ready).toBe(false)
    await settleScan('guest:switch-b')
    expect(result.current.ready).toBe(true)
  })
})
