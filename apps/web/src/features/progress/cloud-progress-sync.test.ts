import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  bindCloudSyncIdentity,
  invalidateCloudSyncIdentity,
  resetCloudProgressSyncForTests,
  syncCloudProgress,
} from './cloud-progress-sync'
import { defaultGuestProgress, readGuestProgress, writeGuestProgress } from './local-progress'

const OWNER = 'user:account-123'
const OTHER = 'user:account-999'

function okJson(body: unknown) {
  return { ok: true, status: 200, json: async () => body }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

describe('cloud progress sync (OPS-103 F-01/F-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    resetCloudProgressSyncForTests()
  })

  it('guests never sync', async () => {
    const fetchImpl = vi.fn()
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress('guest:abc')).toBe(false)
    expect(await syncCloudProgress(null)).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('merges cloud completions into the local envelope (new-device restore)', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn().mockResolvedValue(
      okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01', 'G1-U1-L01'] }),
    )
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(readGuestProgress(OWNER).completedCourseIds?.sort()).toEqual(['G0-U1-L01', 'G1-U1-L01'])
    // Other account untouched: no cross-read.
    expect(readGuestProgress(OTHER).completedCourseIds ?? []).toEqual([])
    // F-01: GET carries the expected identity.
    expect(fetchImpl.mock.calls[0][0]).toContain(
      `expectedOwner=${encodeURIComponent(OWNER)}`,
    )
  })

  it('pushes local completions missing in the cloud with expected identity', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: [] }))
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER }))
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const pushBody = JSON.parse(fetchImpl.mock.calls[1][1].body)
    expect(pushBody).toEqual({ expectedOwner: OWNER, completedCourseIds: ['G0-U1-L01'] })
  })

  it('no consent / server error leaves local progress untouched', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
  })

  it('discards a payload whose owner does not match the bound identity', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      okJson({ owner: OTHER, completedCourseIds: ['G1-U1-L01'] }),
    ))
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
    expect(readGuestProgress(OTHER).completedCourseIds ?? []).toEqual([])
  })

  // F-01 negative: delayed GET resolving after an A → B switch must not
  // write A's cloud data into either envelope.
  it('delayed GET after A→B switch writes nowhere', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G2-U1-L01'] }, OTHER)
    const gate = deferred<unknown>()
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(gate.promise))
    const pending = syncCloudProgress(OWNER)
    bindCloudSyncIdentity(OTHER)
    gate.resolve(okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01', 'G1-U1-L01'] }))
    expect(await pending).toBe(false)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
    expect(readGuestProgress(OTHER).completedCourseIds).toEqual(['G2-U1-L01'])
  })

  // F-01 negative: delayed POST — identity switches while the push is in
  // flight; the run is aborted/discarded and B is never written.
  it('delayed POST after A→B switch is discarded, B untouched', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G2-U1-L01'] }, OTHER)
    const gate = deferred<unknown>()
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: [] }))
      .mockReturnValueOnce(gate.promise)
    vi.stubGlobal('fetch', fetchImpl)
    const pending = syncCloudProgress(OWNER)
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2))
    // The in-flight POST is bound to A and carries an abort signal.
    expect(JSON.parse(fetchImpl.mock.calls[1][1].body).expectedOwner).toBe(OWNER)
    expect(fetchImpl.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal)
    bindCloudSyncIdentity(OTHER)
    expect(fetchImpl.mock.calls[1][1].signal.aborted).toBe(true)
    gate.resolve(okJson({ ok: true, owner: OWNER }))
    expect(await pending).toBe(false)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
    expect(readGuestProgress(OTHER).completedCourseIds).toEqual(['G2-U1-L01'])
  })

  // F-01 negative: double-tab switch — this tab first loses the identity
  // (fail-closed revalidation) and then adopts B; A's late response is
  // discarded at both steps.
  it('double-tab switch (identity drop then B) discards A response', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: [] }, OWNER)
    const gate = deferred<unknown>()
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(gate.promise))
    const pending = syncCloudProgress(OWNER)
    bindCloudSyncIdentity(null)
    bindCloudSyncIdentity(OTHER)
    gate.resolve(okJson({ owner: OWNER, completedCourseIds: ['G1-U1-L01'] }))
    expect(await pending).toBe(false)
    expect(readGuestProgress(OWNER).completedCourseIds ?? []).toEqual([])
    expect(readGuestProgress(OTHER).completedCourseIds ?? []).toEqual([])
  })

  // F-01 negative: sign-out during sync cancels the run; the late
  // response writes neither local nor (via a follow-up POST) cloud.
  it('sign-out during sync discards the late response and never POSTs', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const gate = deferred<unknown>()
    const fetchImpl = vi.fn().mockReturnValue(gate.promise)
    vi.stubGlobal('fetch', fetchImpl)
    const pending = syncCloudProgress(OWNER)
    invalidateCloudSyncIdentity()
    gate.resolve(okJson({ owner: OWNER, completedCourseIds: [] }))
    expect(await pending).toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
  })

  // F-02: no permanent one-shot — a new completion after a successful
  // sync syncs again; an unchanged signature does not refetch.
  it('syncs again when progress changes, dedupes when unchanged', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER }))
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    // Unchanged: no duplicate request.
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    // New completion: version changed, sync runs and pushes.
    writeGuestProgress(
      { ...readGuestProgress(OWNER), completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] },
      OWNER,
    )
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    expect(JSON.parse(fetchImpl.mock.calls[2][1].body).completedCourseIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
  })

  // F-02: failure is retryable on the next trigger (no permanent block).
  it('retries after a failed sync', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  // F-02: concurrent triggers for the same owner are single-flight.
  it('single-flights concurrent triggers for the same owner', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const gate = deferred<unknown>()
    const fetchImpl = vi.fn().mockReturnValue(gate.promise)
    vi.stubGlobal('fetch', fetchImpl)
    const first = syncCloudProgress(OWNER, { force: true })
    const second = syncCloudProgress(OWNER, { force: true })
    const third = syncCloudProgress(OWNER)
    gate.resolve(okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
    expect(await Promise.all([first, second, third])).toEqual([true, true, true])
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})
