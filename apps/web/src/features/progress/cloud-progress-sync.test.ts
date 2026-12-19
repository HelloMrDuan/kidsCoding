import { beforeEach, describe, expect, it, vi } from 'vitest'

import { resetCloudProgressSyncForTests, syncCloudProgress } from './cloud-progress-sync'
import { defaultGuestProgress, readGuestProgress, writeGuestProgress } from './local-progress'

const OWNER = 'user:account-123'
const OTHER = 'user:account-999'

describe('cloud progress sync (OPS-103)', () => {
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
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ completedCourseIds: ['G0-U1-L01', 'G1-U1-L01'] }) }))
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(readGuestProgress(OWNER).completedCourseIds?.sort()).toEqual(['G0-U1-L01', 'G1-U1-L01'])
    // Other account untouched: no cross-read.
    expect(readGuestProgress(OTHER).completedCourseIds ?? []).toEqual([])
  })

  it('pushes local completions missing in the cloud', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ completedCourseIds: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) })
    vi.stubGlobal('fetch', fetchImpl)
    expect(await syncCloudProgress(OWNER)).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const pushBody = JSON.parse(fetchImpl.mock.calls[1][1].body)
    expect(pushBody.completedCourseIds).toEqual(['G0-U1-L01'])
  })

  it('no consent / server error leaves local progress untouched', async () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G0-U1-L01'] }, OWNER)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    expect(await syncCloudProgress(OWNER)).toBe(false)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
  })
})
