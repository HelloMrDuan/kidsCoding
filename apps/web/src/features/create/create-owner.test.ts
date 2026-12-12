// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ hasSupabaseEnv: vi.fn(), getUser: vi.fn(), cookieValue: vi.fn() }))
vi.mock('@/lib/env', () => ({ hasSupabaseEnv: mocks.hasSupabaseEnv }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: async () => ({ auth: { getUser: mocks.getUser } }) }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === 'kc_guest_id' && mocks.cookieValue() ? { value: mocks.cookieValue() } : undefined) }),
}))
import { currentCreateOwner } from './create-owner'

const GUEST_ID = '123e4567-e89b-42d3-a456-426614174000'

describe('Workspace identity', () => {
  beforeEach(() => {
    mocks.cookieValue.mockReturnValue(undefined)
  })

  it('uses the verified user ID', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.getUser.mockResolvedValueOnce({ data: { user: { id: 'abcd' } }, error: null })
    await expect(currentCreateOwner()).resolves.toBe('user:abcd')
  })

  it('R4: a visitor with the guest cookie is the concrete guest, same as the lesson source', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.cookieValue.mockReturnValue(GUEST_ID)
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthSessionMissingError' } })
    await expect(currentCreateOwner()).resolves.toBe(`guest:${GUEST_ID}`)
  })

  it('R4: no cookie is fail-closed null, never the shared bare guest', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthSessionMissingError' } })
    await expect(currentCreateOwner()).resolves.toBeNull()
    mocks.cookieValue.mockReturnValue('not-a-uuid')
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthSessionMissingError' } })
    await expect(currentCreateOwner()).resolves.toBeNull()
  })

  it('does not open a fallback library on a failed account verification', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(true)
    mocks.cookieValue.mockReturnValue(GUEST_ID)
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: 'AuthRetryableFetchError' } })
    await expect(currentCreateOwner()).resolves.toBeNull()
    mocks.getUser.mockRejectedValueOnce(new Error('offline'))
    await expect(currentCreateOwner()).resolves.toBeNull()
  })

  it('without Supabase env the cookie still identifies the visitor, and only the cookie', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    mocks.cookieValue.mockReturnValue(GUEST_ID)
    await expect(currentCreateOwner()).resolves.toBe(`guest:${GUEST_ID}`)
    mocks.cookieValue.mockReturnValue(undefined)
    await expect(currentCreateOwner()).resolves.toBeNull()
  })
})
