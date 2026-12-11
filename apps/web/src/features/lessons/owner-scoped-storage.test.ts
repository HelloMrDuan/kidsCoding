import { beforeEach, describe, expect, it } from 'vitest'

import { LESSON_DRAFT_OWNER_STORAGE_KEY } from './legacy-draft-claim'
import { readOwnerScoped, removeOwnerScoped, writeOwnerScoped } from './owner-scoped-storage'

const A = 'guest:11111111-1111-4111-8111-111111111111'
const B = 'guest:22222222-2222-4222-8222-222222222222'
const KEY = 'kids-example-v1:L01'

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

  it('legacy global value is exclusive-claim only and the original is preserved', () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    expect(readOwnerScoped('user:alice', KEY)).toBeNull()
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBe(A)
    expect(readOwnerScoped(B, KEY)).toBeNull()
    // Claimant writes copy into its scoped key; legacy original untouched.
    writeOwnerScoped(A, KEY, 'a-new')
    expect(window.localStorage.getItem(KEY)).toBe('legacy-work')
    expect(readOwnerScoped(B, KEY)).toBeNull()
  })

  it('explicit delete by the claimant clears the legacy original so work cannot reappear', () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    removeOwnerScoped(A, KEY)
    expect(window.localStorage.getItem(KEY)).toBeNull()
    expect(readOwnerScoped(A, KEY)).toBeNull()
  })

  it('delete by another guest or an account never touches the claimed legacy original', () => {
    window.localStorage.setItem(KEY, 'legacy-work')
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
    removeOwnerScoped(B, KEY)
    removeOwnerScoped('user:alice', KEY)
    expect(window.localStorage.getItem(KEY)).toBe('legacy-work')
    expect(readOwnerScoped(A, KEY)).toBe('legacy-work')
  })
})
