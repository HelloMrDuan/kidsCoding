import { cookies } from 'next/headers'

import { guestOwnerFromCookie, GUEST_COOKIE_NAME } from '@/features/lessons/guest-cookie'
import { hasSupabaseEnv } from '@/lib/env'
import { createServerSupabaseClient } from '@/lib/supabase/server'

/**
 * R4: a verified account is `user:<id>`; a visitor with the guest cookie
 * (minted by the proxy on first document visit) is `guest:<id>`; a missing,
 * empty or malformed cookie and any verification failure resolve to `null`
 * (fail-closed) — never the shared bare `guest` namespace.
 */
export async function currentLessonDraftOwner(): Promise<string | null> {
  try {
    if (hasSupabaseEnv()) {
      const client = await createServerSupabaseClient()
      const { data, error } = await client.auth.getUser()
      if (data.user) return `user:${data.user.id}`
      if (error && error.name !== 'AuthSessionMissingError') return null
    }
    return guestOwnerFromCookie((await cookies()).get(GUEST_COOKIE_NAME)?.value)
  } catch {
    return null
  }
}
