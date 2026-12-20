import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  bindCloudSyncIdentity,
  invalidateCloudSyncIdentity,
  resetCloudProgressSyncForTests,
  restoreCloudSyncIdentityAfterFailedSignOut,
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
    // Identity lifecycle: sync only runs for the owner confirmed via
    // bindCloudSyncIdentity; tests start from a confirmed OWNER.
    bindCloudSyncIdentity(OWNER)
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
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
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
    gate.resolve(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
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
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] }))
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
  // 反例 1: a completion recorded while the POST is in flight is not in
  // the server-confirmed set, so sync must continue until it is pushed;
  // the synced signature must never claim it early.
  it('completion added during delayed POST keeps syncing until confirmed', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const gate = deferred<unknown>()
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: [] }))
      .mockReturnValueOnce(gate.promise)
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] }))
    vi.stubGlobal('fetch', fetchImpl)
    const pending = syncCloudProgress(OWNER)
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2))
    // New completion lands while the first POST is still in flight.
    writeGuestProgress(
      { ...readGuestProgress(OWNER), completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] },
      OWNER,
    )
    gate.resolve(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
    expect(await pending).toBe(true)
    // Follow-up GET+POST pushed the mid-flight completion.
    expect(fetchImpl).toHaveBeenCalledTimes(4)
    expect(JSON.parse(fetchImpl.mock.calls[3][1].body).completedCourseIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
    // Now genuinely synced: unchanged signature does not refetch.
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  // 反例 1b: a completion added while the GET response is being parsed
  // is union-merged and pushed in the same run.
  it('completion added during GET parsing is pushed, not marked synced', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => {
          writeGuestProgress(
            { ...readGuestProgress(OWNER), completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] },
            OWNER,
          )
          return { owner: OWNER, completedCourseIds: ['G0-U1-L01'] }
        },
      })
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01', 'G0-U1-L02'] }))
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(JSON.parse(fetchImpl.mock.calls[1][1].body).completedCourseIds).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
    ])
  })

  // 反例 1c: server confirms only part of the attempted set — the run
  // must not report synced and must not spin in a tight loop.
  it('partially confirmed POST is not reported as synced', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: [] }))
      .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER, completedCourseIds: [] }))
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  // 退出期间旧事件回调: listeners captured before sign-out (progress
  // change / consent granted / online) calling sync for the old owner
  // must not resurrect the cancelled lifecycle.
  it('stale callbacks after sign-out do not reactivate sync', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn().mockResolvedValue(
      okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }),
    )
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    invalidateCloudSyncIdentity()
    // Stale callbacks fire with the captured owner.
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    // Explicit re-bind from the confirmed identity source (e.g. failed
    // sign-out restore / fresh login) re-enables sync.
    bindCloudSyncIdentity(OWNER)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  // Stale callback for A after switching to B must not switch back.
  it('stale callback for previous account does not switch identity back', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn().mockResolvedValue(
      okJson({ owner: OTHER, completedCourseIds: [] }),
    )
    vi.stubGlobal('fetch', fetchImpl)
    bindCloudSyncIdentity(OWNER)
    bindCloudSyncIdentity(OTHER)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(await syncCloudProgress(OTHER, { force: true })).toBe(true)
    expect(fetchImpl.mock.calls[0][0]).toContain(
      `expectedOwner=${encodeURIComponent(OTHER)}`,
    )
  })

  // 身份生命周期收尾 1: A → B → sign-out. Stale callbacks for either
  // old identity must issue zero requests and resurrect neither.
  it('A→B→sign-out: stale callbacks for A and B issue zero requests', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G2-U1-L01'] }, OTHER)
    const fetchImpl = vi.fn().mockResolvedValue(
      okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }),
    )
    vi.stubGlobal('fetch', fetchImpl)
    bindCloudSyncIdentity(OWNER)
    bindCloudSyncIdentity(OTHER)
    invalidateCloudSyncIdentity(OTHER)
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
    expect(await syncCloudProgress(OTHER)).toBe(false)
    expect(await syncCloudProgress(OTHER, { force: true })).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  // 身份生命周期收尾 2: sync never binds an identity by itself.
  it('unbound identity never syncs', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
    vi.stubGlobal('fetch', fetchImpl)
    resetCloudProgressSyncForTests()
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  // 身份生命周期收尾 3: a normal re-login confirmed through the
  // identity source re-enables sync for that owner.
  it('re-login with confirmed identity restores sync', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn().mockResolvedValue(
      okJson({ owner: OWNER, completedCourseIds: ['G0-U1-L01'] }),
    )
    vi.stubGlobal('fetch', fetchImpl)
    bindCloudSyncIdentity(OTHER)
    invalidateCloudSyncIdentity(OTHER)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
    bindCloudSyncIdentity(OWNER)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(fetchImpl.mock.calls[0][0]).toContain(
      `expectedOwner=${encodeURIComponent(OWNER)}`,
    )
  })

  // 身份生命周期收尾 4: failed sign-out restore must not overwrite a
  // newer identity confirmed while sign-out was in flight; with no
  // takeover it restores the still-signed-in identity.
  it('failed sign-out restore does not overwrite switched identity', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G2-U1-L01'] }, OTHER)
    const fetchImpl = vi.fn().mockImplementation(async (url: string) =>
      okJson({
        owner: url.includes(encodeURIComponent(OTHER)) ? OTHER : OWNER,
        completedCourseIds: url.includes(encodeURIComponent(OTHER))
          ? ['G2-U1-L01']
          : ['G0-U1-L01'],
      }),
    )
    vi.stubGlobal('fetch', fetchImpl)
    // A starts sign-out; meanwhile B is confirmed (other tab switch);
    // A's sign-out then fails and tries to restore.
    bindCloudSyncIdentity(OWNER)
    invalidateCloudSyncIdentity(OWNER)
    bindCloudSyncIdentity(OTHER)
    restoreCloudSyncIdentityAfterFailedSignOut(OWNER)
    expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(await syncCloudProgress(OTHER, { force: true })).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    // No takeover: restore re-enables the still-signed-in identity.
    invalidateCloudSyncIdentity(OTHER)
    restoreCloudSyncIdentityAfterFailedSignOut(OTHER)
    expect(await syncCloudProgress(OTHER, { force: true })).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  // OPS-106: offline completion syncs after recovery with no navigation:
  // a failed run retries with backoff until it succeeds.
  it('retries a failed sync with backoff until success', async () => {
    vi.useFakeTimers()
    try {
      writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
      const fetchImpl = vi.fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(okJson({ owner: OWNER, completedCourseIds: [] }))
        .mockResolvedValueOnce(okJson({ ok: true, owner: OWNER, completedCourseIds: ['G0-U1-L01'] }))
      vi.stubGlobal('fetch', fetchImpl)
      expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
      expect(fetchImpl).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(3_000)
      expect(fetchImpl).toHaveBeenCalledTimes(3)
      const pushBody = JSON.parse(fetchImpl.mock.calls[2][1].body)
      expect(pushBody.completedCourseIds).toEqual(['G0-U1-L01'])
      // Success stops the retry chain.
      await vi.advanceTimersByTimeAsync(120_000)
      expect(fetchImpl).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('identity change cancels a pending retry', async () => {
    vi.useFakeTimers()
    try {
      writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
      const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'))
      vi.stubGlobal('fetch', fetchImpl)
      expect(await syncCloudProgress(OWNER, { force: true })).toBe(false)
      bindCloudSyncIdentity(null)
      await vi.advanceTimersByTimeAsync(120_000)
      expect(fetchImpl).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
