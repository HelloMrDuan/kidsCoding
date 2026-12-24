import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

import {
  GUEST_COOKIE_NAME,
  GUEST_COOKIE_OPTIONS,
  guestCookieSecure,
  shouldMintGuestCookie,
} from '@/features/lessons/guest-cookie'
import { getRequiredEnv, hasSupabaseEnv } from '@/lib/env'

/**
 * R4 first-visit guest identity. When a document request arrives without a
 * valid `kc_guest_id`, mint one and inject it into the request cookies so
 * server components in THIS request already resolve `guest:<id>` (not the
 * shared bare `guest`). The Set-Cookie is only persisted for visitors: a
 * signed-in account keeps its `user:<id>` identity and is not given a guest
 * cookie it never asked for.
 */
function mintGuestId(request: NextRequest): string | null {
  const cookieValue = request.cookies.get(GUEST_COOKIE_NAME)?.value
  if (!shouldMintGuestCookie({ method: request.method, headers: request.headers, cookieValue })) {
    return null
  }
  const guestId = crypto.randomUUID()
  request.cookies.set(GUEST_COOKIE_NAME, guestId)
  return guestId
}

function persistGuestCookie(request: NextRequest, response: NextResponse, guestId: string | null) {
  if (!guestId) return response
  response.cookies.set(GUEST_COOKIE_NAME, guestId, {
    ...GUEST_COOKIE_OPTIONS,
    // OPS-108: Secure follows the actual protocol; a Secure cookie
    // over plain http is never sent back by the browser.
    secure: guestCookieSecure(request),
  })
  return response
}

export async function updateSession(request: NextRequest) {
  const mintedGuestId = mintGuestId(request)

  if (!hasSupabaseEnv()) {
    return persistGuestCookie(request, NextResponse.next({ request }), mintedGuestId)
  }

  let response = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    getRequiredEnv('NEXT_PUBLIC_SUPABASE_URL'),
    getRequiredEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })

          response = NextResponse.next({
            request,
          })

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    },
  )

  const { data } = await supabase.auth.getUser()

  // Signed-in accounts resolve as `user:<id>`; do not persist a guest cookie
  // for them. The injected request cookie is inert for this request because
  // both identity sources prefer the verified user.
  return persistGuestCookie(request, response, data.user ? null : mintedGuestId)
}
