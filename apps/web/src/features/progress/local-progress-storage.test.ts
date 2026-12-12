import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearGuestProgress, defaultGuestProgress, readGuestProgress, writeGuestProgress } from './local-progress'

describe('graduation persistence failures', () => {
  afterEach(() => { vi.restoreAllMocks(); clearGuestProgress('guest:11111111-1111-4111-8111-111111111111') })
  it('retains the persisted reward and project when storage rejects an update', () => {
    clearGuestProgress('guest:11111111-1111-4111-8111-111111111111')
    const stored = { ...defaultGuestProgress, stars: 3, completedLessonIds: ['lesson-12-graduation-show'] }
    writeGuestProgress(stored, 'guest:11111111-1111-4111-8111-111111111111')
    const notification = vi.fn()
    window.addEventListener('kc-progress-change', notification)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    expect(() => writeGuestProgress({ ...stored, stars: 6 }, 'guest:11111111-1111-4111-8111-111111111111')).toThrow()
    expect(readGuestProgress('guest:11111111-1111-4111-8111-111111111111')).toEqual(stored)
    expect(notification).not.toHaveBeenCalled()
    window.removeEventListener('kc-progress-change', notification)
  })

  it('corrupt stored JSON is discarded and reads as default instead of throwing (OPS-046)', () => {
    clearGuestProgress('guest:11111111-1111-4111-8111-111111111111')
    window.localStorage.setItem('kc-progress', '{not json')
    window.localStorage.setItem(`kids-progress-owner-v1:${encodeURIComponent('guest:11111111-1111-4111-8111-111111111111')}:kc-progress`, '{not json')
    expect(() => readGuestProgress('guest:11111111-1111-4111-8111-111111111111')).not.toThrow()
    expect(readGuestProgress('guest:11111111-1111-4111-8111-111111111111')).toEqual(defaultGuestProgress)
    // The corrupt key is gone, so a later read on a fresh page load
    // cannot throw again on the same value.
    expect(window.localStorage.getItem(`kids-progress-owner-v1:${encodeURIComponent('guest:11111111-1111-4111-8111-111111111111')}:kc-progress`)).toBeNull()
  })
})

describe('progress deletion-marker failure (OPS-091 HOLD closeout)', () => {
  const owner = 'guest:22222222-2222-4222-8222-222222222222'
  afterEach(() => { vi.restoreAllMocks(); clearGuestProgress(owner); window.localStorage.removeItem('kc-progress') })

  it('marker write failure aborts the clear, keeps scoped progress, reports failure', () => {
    window.localStorage.setItem('kc-progress', JSON.stringify({ ...defaultGuestProgress, stars: 7 }))
    writeGuestProgress({ ...defaultGuestProgress, stars: 3 }, owner)
    const realSet = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.endsWith('-deleted-v1')) throw new Error('quota')
      return realSet.call(this, key, value)
    })
    expect(clearGuestProgress(owner)).toBe(false)
    vi.restoreAllMocks()
    // Scoped progress was not removed; legacy original preserved.
    expect(readGuestProgress(owner).stars).toBe(3)
    expect(window.localStorage.getItem('kc-progress')).not.toBeNull()
    // Once the marker can land, the clear completes and legacy stays buried.
    expect(clearGuestProgress(owner)).toBe(true)
    expect(readGuestProgress(owner).stars).toBe(0)
    expect(window.localStorage.getItem('kc-progress')).not.toBeNull()
  })
})
