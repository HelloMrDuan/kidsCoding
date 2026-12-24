// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  owner: vi.fn(),
  cookieGetAll: vi.fn(),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: mocks.cookieGetAll }),
}))
vi.mock('@/features/lessons/draft-identity', () => ({
  currentLessonDraftOwner: mocks.owner,
}))

import { isValidGuestId } from '@/features/lessons/guest-cookie'

import { GET } from './route'

function get(url = 'http://1.95.85.122:3000/api/lesson-draft-owner') {
  return GET(new Request(url))
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.cookieGetAll.mockReturnValue([])
})

describe('GET /api/lesson-draft-owner (OPS-108)', () => {
  it('a fresh visitor with no cookie gets a minted guest identity, not owner:null forever', async () => {
    mocks.owner.mockResolvedValue(null)
    const response = await get()
    const body = (await response.json()) as { owner: string }
    expect(body.owner.startsWith('guest:')).toBe(true)
    const guestId = body.owner.slice('guest:'.length)
    expect(isValidGuestId(guestId)).toBe(true)
    const setCookie = response.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`kc_guest_id=${guestId}`)
    expect(setCookie).toContain('HttpOnly')
    // Plain http: a Secure cookie would never be sent back.
    expect(setCookie).not.toContain('Secure')
  })

  it('over https the minted cookie is Secure', async () => {
    mocks.owner.mockResolvedValue(null)
    const response = await get('https://kids.example/api/lesson-draft-owner')
    expect(response.headers.get('set-cookie') ?? '').toContain('Secure')
  })

  it('a malformed guest cookie is replaced with a fresh valid identity', async () => {
    mocks.owner.mockResolvedValue(null)
    mocks.cookieGetAll.mockReturnValue([{ name: 'kc_guest_id', value: 'not-a-uuid' }])
    const response = await get()
    const body = (await response.json()) as { owner: string }
    expect(isValidGuestId(body.owner.slice('guest:'.length))).toBe(true)
    expect(response.headers.get('set-cookie') ?? '').toContain('kc_guest_id=')
  })

  it('an existing identity is confirmed as-is and no cookie is re-set', async () => {
    mocks.owner.mockResolvedValue('guest:123e4567-e89b-42d3-a456-426614174000')
    const response = await get()
    expect(await response.json()).toEqual({
      owner: 'guest:123e4567-e89b-42d3-a456-426614174000',
    })
    expect(response.headers.get('set-cookie') ?? '').not.toContain('kc_guest_id=')
  })

  it('a failing signed-in session stays fail-closed and is never downgraded to guest', async () => {
    mocks.owner.mockResolvedValue(null)
    mocks.cookieGetAll.mockReturnValue([{ name: 'sb-abc-auth-token', value: 'x' }])
    const response = await get()
    expect(await response.json()).toEqual({ owner: null })
    expect(response.headers.get('set-cookie') ?? '').not.toContain('kc_guest_id=')
  })
})
