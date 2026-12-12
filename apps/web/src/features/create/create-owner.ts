import { cookies } from 'next/headers'

import { guestOwnerFromCookie, GUEST_COOKIE_NAME } from '@/features/lessons/guest-cookie'
import { hasSupabaseEnv } from '@/lib/env'
import { createServerSupabaseClient } from '@/lib/supabase/server'

/**
 * R4: the creation identity source answers the same identity as the lesson
 * source (`currentLessonDraftOwner`): a verified account is `user:<id>`, a
 * visitor with the guest cookie is `guest:<id>`, and anything unresolved is
 * `null` (fail-closed). It never answers the shared bare `guest`, so the
 * workspace session endpoint can no longer lock out a concrete guest.
 */
export async function currentCreateOwner(): Promise<string | null> {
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
