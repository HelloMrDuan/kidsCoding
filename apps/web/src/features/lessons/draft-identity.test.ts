// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ hasSupabaseEnv: vi.fn(), getUser: vi.fn(), cookieValue: vi.fn() }))
vi.mock('@/lib/env', () => ({ hasSupabaseEnv: mocks.hasSupabaseEnv }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: async () => ({ auth: { getUser: mocks.getUser } }) }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === 'kc_guest_id' && mocks.cookieValue() ? { value: mocks.cookieValue() } : undefined) }),
}))
import { currentLessonDraftOwner } from './draft-identity'

const GUEST_ID = '123e4567-e89b-42d3-a456-426614174000'

describe('lesson draft identity (R4)', () => {
  beforeEach(() => mocks.cookieValue.mockReturnValue(undefined))

  it('verified account wins over the guest cookie', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.cookieValue.mockReturnValue(GUEST_ID)
    mocks.getUser.mockResolvedValueOnce({ data: { user: { id: 'abcd' } }, error: null })
    await expect(currentLessonDraftOwner()).resolves.toBe('user:abcd')
  })

  it('visitor with cookie is the concrete guest', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.cookieValue.mockReturnValue(GUEST_ID)
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthSessionMissingError' } })
    await expect(currentLessonDraftOwner()).resolves.toBe(`guest:${GUEST_ID}`)
  })

  it('missing/malformed cookie and verification failure are fail-closed null', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthSessionMissingError' } })
    await expect(currentLessonDraftOwner()).resolves.toBeNull()
    mocks.cookieValue.mockReturnValue('')
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthSessionMissingError' } })
    await expect(currentLessonDraftOwner()).resolves.toBeNull()
    mocks.cookieValue.mockReturnValue(GUEST_ID)
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthRetryableFetchError' } })
    await expect(currentLessonDraftOwner()).resolves.toBeNull()
  })
})
