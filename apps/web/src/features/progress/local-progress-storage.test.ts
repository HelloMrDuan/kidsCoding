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
