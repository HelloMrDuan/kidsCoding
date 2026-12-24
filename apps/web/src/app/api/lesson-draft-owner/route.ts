import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'
import {
  GUEST_COOKIE_NAME,
  GUEST_COOKIE_OPTIONS,
  guestCookieSecure,
  hasSupabaseAuthCookie,
} from '@/features/lessons/guest-cookie'

/**
 * OPS-108: identity confirmation must also CREATE the guest identity.
 * Previously this endpoint only reported `owner: null` forever for a
 * fresh visitor whose document request never persisted a guest cookie
 * (e.g. Secure cookie over http), so the learning centre polled
 * "loading" indefinitely and lesson drafts stayed locked. Now, when no
 * identity resolves and the request carries no Supabase auth cookie,
 * mint a guest id, persist it, and confirm it in the same response.
 * A request with an auth cookie whose session fails verification stays
 * fail-closed (`owner: null`) — it is never downgraded to a guest.
 */
export async function GET(request: Request) {
  const owner = await currentLessonDraftOwner()
  const headers = { 'Cache-Control': 'private, no-store' }
  if (owner) return NextResponse.json({ owner }, { headers })

  const cookieStore = await cookies()
  const cookieNames = cookieStore.getAll().map((cookie) => cookie.name)
  if (hasSupabaseAuthCookie(cookieNames)) {
    return NextResponse.json({ owner: null }, { headers })
  }

  const guestId = crypto.randomUUID()
  const response = NextResponse.json({ owner: `guest:${guestId}` }, { headers })
  response.cookies.set(GUEST_COOKIE_NAME, guestId, {
    ...GUEST_COOKIE_OPTIONS,
    secure: guestCookieSecure(request),
  })
  return response
}
