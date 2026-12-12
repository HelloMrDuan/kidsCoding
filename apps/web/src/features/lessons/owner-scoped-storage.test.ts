import { beforeEach, describe, expect, it, vi } from 'vitest'

import { legacyDeletedKey, LESSON_DRAFT_OWNER_STORAGE_KEY } from './legacy-draft-claim'
import { preclaimLegacyArchives } from './legacy-preclaim'
import { readOwnerScoped, removeOwnerScoped, writeOwnerScoped } from './owner-scoped-storage'

const A = 'guest:11111111-1111-4111-8111-111111111111'
const B = 'guest:22222222-2222-4222-8222-222222222222'
const KEY = 'kidscoding-draft:L01'

describe('owner-scoped storage (R4)', () => {
  beforeEach(() => window.localStorage.clear())

  it('isolates two guests and an account; unknown identity fails closed', () => {
    expect(writeOwnerScoped(A, KEY, 'a-work')).toBe(true)
    expect(writeOwnerScoped(B, KEY, 'b-work')).toBe(true)
    expect(readOwnerScoped(A, KEY)).toBe('a-work')
    expect(readOwnerScoped(B, KEY)).toBe('b-work')
    expect(readOwnerScoped('user:alice', KEY)).toBeNull()
    expect(readOwnerScoped(null, KEY)).toBeNull()
    expect(readOwnerScoped('', KEY)).toBeNull()
    expect(writeOwnerScoped(null, KEY, 'shared')).toBe(false)
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })

  it('legacy global value is exclusive-claim only and the original is preserved', async () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    expect(readOwnerScoped('user:alice', KEY)).toBeNull()
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBe(A)
    expect(readOwnerScoped(B, KEY)).toBeNull()
    // Claimant writes copy into its scoped key; legacy original untouched.
    writeOwnerScoped(A, KEY, 'a-new')
    expect(window.localStorage.getItem(KEY)).toBe('legacy-work')
    expect(readOwnerScoped(B, KEY)).toBeNull()
  })

  it('explicit delete by the claimant marks deletion, preserves the original, and never resurrects', async () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    expect(removeOwnerScoped(A, KEY)).toBe(true)
    // OPS-057-style marker: the historical original stays byte-identical,
    // but the claim fallback can no longer resurrect it for A.
    expect(window.localStorage.getItem(KEY)).toBe('legacy-work')
    expect(readOwnerScoped(A, KEY)).toBeNull()
    expect(readOwnerScoped(B, KEY)).toBeNull()
    // Saving genuinely new work lifts the marker for the scoped value.
    writeOwnerScoped(A, KEY, 'a-fresh')
    expect(readOwnerScoped(A, KEY)).toBe('a-fresh')
  })

  it('rejects bare guest, empty suffix and malformed owners on normal reads/writes', () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    for (const bad of ['guest', 'guest:', 'user:', 'guest:has space', 'guest:a/b', 'guest:a:b', 'admin:root', '']) {
      expect(readOwnerScoped(bad, KEY)).toBeNull()
      expect(writeOwnerScoped(bad, KEY, 'x')).toBe(false)
    }
    expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('a failed claim-stamp write never releases the legacy value', async () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    const original = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === LESSON_DRAFT_OWNER_STORAGE_KEY) throw new Error('quota')
      return original.call(this, key, value)
    })
    try {
      await preclaimLegacyArchives(A)
      expect(readOwnerScoped(A, KEY)).toBeNull()
      expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBeNull()
    } finally {
      spy.mockRestore()
    }
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
  })

  it('delete by another guest or an account never touches the claimed legacy original', async () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    removeOwnerScoped(B, KEY)
    removeOwnerScoped('user:alice', KEY)
    expect(window.localStorage.getItem(KEY)).toBe('legacy-work')
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
  })

  it('a failed deletion-marker write aborts the delete and keeps the scoped value', async () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    await preclaimLegacyArchives(A)
    expect(writeOwnerScoped(A, KEY, 'a-work')).toBe(true)
    const original = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === legacyDeletedKey(A, KEY)) throw new Error('quota')
      return original.call(this, key, value)
    })
    try {
      expect(removeOwnerScoped(A, KEY)).toBe(false)
    } finally {
      spy.mockRestore()
    }
    // The scoped value was not removed, so re-reading neither loses it
    // nor resurrects the legacy original in its place.
    expect(readOwnerScoped(A, KEY)).toBe('a-work')
    expect(window.localStorage.getItem(KEY)).toBe('legacy-work')
    // Once the marker can land, the delete completes and stays deleted.
    expect(removeOwnerScoped(A, KEY)).toBe(true)
    expect(readOwnerScoped(A, KEY)).toBeNull()
  })

  it('a deletion-marker read error fails closed and never releases the legacy value', async () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    const original = Storage.prototype.getItem
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
      if (key === legacyDeletedKey(A, KEY)) throw new Error('storage fault')
      return original.call(this, key)
    })
    try {
      expect(readOwnerScoped(A, KEY)).toBeNull()
    } finally {
      spy.mockRestore()
    }
    // The fault hid the value; it did not delete it.
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
  })
})
