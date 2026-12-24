// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({ hasSupabaseEnv: vi.fn() }))
vi.mock('@/lib/env', () => ({
  hasSupabaseEnv: mocks.hasSupabaseEnv,
  getRequiredEnv: () => 'https://example.supabase.co',
}))
import {
  guestCookieSecure,
  guestOwnerFromCookie,
  hasSupabaseAuthCookie,
  isValidGuestId,
  shouldMintGuestCookie,
} from './guest-cookie'
import { updateSession } from '@/lib/supabase/proxy'

const GUEST_ID = '123e4567-e89b-42d3-a456-426614174000'

function documentRequest(cookie?: string, url = 'https://kids.example/learn/map') {
  return new NextRequest(url, {
    headers: {
      accept: 'text/html',
      'sec-fetch-dest': 'document',
      ...(cookie ? { cookie } : {}),
    },
  })
}

describe('guest cookie identity', () => {
  it('only a uuid cookie confirms a guest; missing/empty/malformed is fail-closed', () => {
    expect(guestOwnerFromCookie(GUEST_ID)).toBe(`guest:${GUEST_ID}`)
    expect(guestOwnerFromCookie(undefined)).toBeNull()
    expect(guestOwnerFromCookie(null)).toBeNull()
    expect(guestOwnerFromCookie('')).toBeNull()
    expect(guestOwnerFromCookie('guest')).toBeNull()
    expect(isValidGuestId('../etc')).toBe(false)
  })

  it('mints only on document GETs without a valid cookie', () => {
    const html = new Headers({ accept: 'text/html', 'sec-fetch-dest': 'document' })
    expect(shouldMintGuestCookie({ method: 'GET', headers: html, cookieValue: undefined })).toBe(true)
    expect(shouldMintGuestCookie({ method: 'GET', headers: html, cookieValue: GUEST_ID })).toBe(false)
    expect(shouldMintGuestCookie({ method: 'POST', headers: html, cookieValue: undefined })).toBe(false)
    const rsc = new Headers({ accept: 'text/x-component', 'sec-fetch-dest': 'empty' })
    expect(shouldMintGuestCookie({ method: 'GET', headers: rsc, cookieValue: undefined })).toBe(false)
  })

  it('first visit: the minted id is injected into this request and persisted for 30 days', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    const request = documentRequest()
    const response = await updateSession(request)
    const injected = request.cookies.get('kc_guest_id')?.value
    expect(isValidGuestId(injected)).toBe(true)
    const setCookie = response.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`kc_guest_id=${injected}`)
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('Max-Age=2592000')
    expect(setCookie).toContain('Path=/')
  })

  it('a returning visitor keeps the same identity; no new cookie is set', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    const request = documentRequest(`kc_guest_id=${GUEST_ID}`)
    const response = await updateSession(request)
    expect(request.cookies.get('kc_guest_id')?.value).toBe(GUEST_ID)
    expect(response.headers.get('set-cookie') ?? '').not.toContain('kc_guest_id=')
  })

  it('concurrent first visits converge: the stored cookie wins and later requests share one identity', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    // Two tabs race their very first navigation: each response mints an id.
    const [a, b] = await Promise.all([updateSession(documentRequest()), updateSession(documentRequest())])
    const ids = [a, b].map((r) => /kc_guest_id=([0-9a-f-]{36})/.exec(r.headers.get('set-cookie') ?? '')?.[1])
    expect(ids[0]).toBeTruthy()
    expect(ids[1]).toBeTruthy()
    // The browser stores the last Set-Cookie; every later request presents
    // that one id and is never re-minted, so the identity is stable from
    // then on. (The same cookie is one identity, not two isolated ones.)
    const winner = ids[1] as string
    const later = documentRequest(`kc_guest_id=${winner}`)
    const response = await updateSession(later)
    expect(later.cookies.get('kc_guest_id')?.value).toBe(winner)
    expect(response.headers.get('set-cookie') ?? '').not.toContain('kc_guest_id=')
  })

  // OPS-108: Secure follows the actual protocol. Over plain http the
  // minted cookie must not be Secure or the browser never sends it
  // back and the visitor can never be confirmed.
  it('mints a non-Secure cookie over http and a Secure one over https', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    const httpResponse = await updateSession(
      documentRequest(undefined, 'http://1.95.85.122:3000/learn/map'),
    )
    const httpCookie = httpResponse.headers.get('set-cookie') ?? ''
    expect(httpCookie).toContain('kc_guest_id=')
    expect(httpCookie).not.toContain('Secure')

    const httpsResponse = await updateSession(documentRequest())
    expect(httpsResponse.headers.get('set-cookie') ?? '').toContain('Secure')
  })

  it('a malformed guest cookie is re-minted on the next document visit', async () => {
    mocks.hasSupabaseEnv.mockReturnValue(false)
    const request = documentRequest('kc_guest_id=not-a-uuid')
    const response = await updateSession(request)
    const injected = request.cookies.get('kc_guest_id')?.value
    expect(isValidGuestId(injected)).toBe(true)
    expect(response.headers.get('set-cookie') ?? '').toContain(`kc_guest_id=${injected}`)
  })

  it('guestCookieSecure honours x-forwarded-proto over the request URL', () => {
    const proxied = new Headers({ 'x-forwarded-proto': 'https' })
    expect(guestCookieSecure({ headers: proxied, url: 'http://internal:3000/' })).toBe(true)
    const plain = new Headers({ 'x-forwarded-proto': 'http' })
    expect(guestCookieSecure({ headers: plain, url: 'https://kids.example/' })).toBe(false)
    expect(guestCookieSecure({ headers: new Headers(), url: 'http://kids.example/' })).toBe(false)
    expect(guestCookieSecure({ headers: new Headers(), url: 'https://kids.example/' })).toBe(true)
  })

  it('detects Supabase auth cookies so a failing session is never downgraded to guest', () => {
    expect(hasSupabaseAuthCookie(['kc_guest_id'])).toBe(false)
    expect(hasSupabaseAuthCookie(['sb-abc-auth-token'])).toBe(true)
    expect(hasSupabaseAuthCookie(['sb-abc-auth-token.0', 'other'])).toBe(true)
    expect(hasSupabaseAuthCookie([])).toBe(false)
  })
})
