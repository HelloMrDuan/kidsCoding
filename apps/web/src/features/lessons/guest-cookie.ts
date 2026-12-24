/**
 * R4: the one guest-identity cookie. Both server identity sources
 * (`currentLessonDraftOwner`, `currentCreateOwner`) resolve a visitor as
 * `guest:<kc_guest_id>`; the proxy mints the cookie on the first document
 * request so a visitor is never the shared bare `guest` namespace.
 */
export const GUEST_COOKIE_NAME = 'kc_guest_id'

const GUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidGuestId(value: string | null | undefined): value is string {
  return typeof value === 'string' && GUEST_ID_PATTERN.test(value)
}

/**
 * The confirmed guest owner for a cookie value, or `null` when the cookie is
 * missing/empty/malformed. `null` is fail-closed: callers must not fall back
 * to the shared bare `guest` namespace for reads or writes.
 */
export function guestOwnerFromCookie(value: string | null | undefined): string | null {
  return isValidGuestId(value) ? `guest:${value}` : null
}

export const GUEST_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
} as const

/**
 * OPS-108: `Secure` must follow the actual request protocol, not
 * NODE_ENV. A production build served over plain http (IP-direct
 * deployment) set a Secure guest cookie the browser never sent back,
 * so the visitor's identity could never be confirmed. Behind a TLS
 * terminator the forwarded proto wins; otherwise the request URL.
 */
export function guestCookieSecure(request: {
  headers: Pick<Headers, 'get'>
  url?: string
}): boolean {
  const forwarded = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  if (forwarded) return forwarded === 'https'
  if (request.url) {
    try {
      return new URL(request.url).protocol === 'https:'
    } catch {
      return false
    }
  }
  return false
}

/**
 * OPS-108: a request carrying a Supabase auth cookie belongs to a
 * (possibly failing) signed-in session. Identity resolution stays
 * fail-closed for it — never downgrade it to a freshly minted guest.
 */
export function hasSupabaseAuthCookie(cookieNames: Iterable<string>): boolean {
  for (const name of cookieNames) {
    if (name.startsWith('sb-') && name.includes('-auth-token')) return true
  }
  return false
}

/**
 * Only document navigations mint a guest id. Minting on every subresource /
 * RSC / API request would let parallel first-load requests each invent a
 * different id, and the browser would keep whichever Set-Cookie landed last
 * while earlier renders already used another identity. A document response
 * stores the cookie before its subrequests run, so the whole first page —
 * and every later request — shares the one id minted here. Two tabs racing
 * their very first navigation can still mint two ids; the last cookie wins
 * and later requests converge on it (no data is written during the race
 * itself: identity is only read for rendering until the child interacts).
 */
export function shouldMintGuestCookie(request: {
  method: string
  headers: Pick<Headers, 'get'>
  cookieValue: string | null | undefined
}): boolean {
  if (isValidGuestId(request.cookieValue)) return false
  if (request.method !== 'GET') return false
  const dest = request.headers.get('sec-fetch-dest')
  if (dest === 'document' || dest === 'iframe') return true
  if (dest) return false
  const accept = request.headers.get('accept') ?? ''
  return accept.includes('text/html')
}
