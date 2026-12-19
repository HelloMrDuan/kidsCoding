import { NextResponse } from 'next/server'

import { COMPLETION_EXCEPTION_IDS, openCourseIds } from '@/features/progress/course-completion'
import { hasSupabaseEnv } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'
import { createServerSupabaseClient } from '@/lib/supabase/server'

/**
 * OPS-103: cloud sync for the unified completion registry.
 *
 * - Authenticated session only; the user id always comes from the session,
 *   never from the request body (no cross-account writes/reads).
 * - Guardian consent (scope fixed server-side, same as guardian-consent)
 *   is required before any progress leaves or enters the cloud.
 * - Only real open-course ids are stored; the G2-U2-L02 exception and any
 *   unknown id are dropped, never recorded as completed.
 * - Writes go through the service-role client because progress_records is
 *   owner-read-only under RLS (child privacy hardening).
 */
export const runtime = 'nodejs'
const HEADERS = { 'Cache-Control': 'private, no-store' }
const CONSENT_SCOPE = 'cloud-drafts'
const MAX_IDS = 512

async function requireConsentedUser() {
  if (!hasSupabaseEnv()) {
    return { error: NextResponse.json({ error: 'cloud-sync-not-configured' }, { status: 503, headers: HEADERS }) }
  }
  const client = await createServerSupabaseClient()
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user) {
    return { error: NextResponse.json({ error: 'authentication-required' }, { status: 401, headers: HEADERS }) }
  }
  const { data: consent, error: consentError } = await client
    .from('guardian_consents')
    .select('granted_at')
    .eq('user_id', user.id)
    .eq('scope', CONSENT_SCOPE)
    .maybeSingle()
  if (consentError) {
    return { error: NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS }) }
  }
  if (!consent) {
    return { error: NextResponse.json({ error: 'guardian-consent-required' }, { status: 403, headers: HEADERS }) }
  }
  return { user }
}

export async function GET() {
  const { user, error } = await requireConsentedUser()
  if (error || !user) return error
  const admin = createAdminClient()
  const { data, error: readError } = await admin
    .from('progress_records')
    .select('lesson_id')
    .eq('user_id', user.id)
    .eq('status', 'completed')
  if (readError) {
    return NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS })
  }
  const open = new Set(openCourseIds())
  const completedCourseIds = [...new Set((data ?? []).map((row) => row.lesson_id))]
    .filter((id) => open.has(id) && !COMPLETION_EXCEPTION_IDS.has(id))
    .sort()
  return NextResponse.json({ completedCourseIds }, { headers: HEADERS })
}

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'cross-site-request' }, { status: 403, headers: HEADERS })
  }
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'cross-origin-request' }, { status: 403, headers: HEADERS })
  }
  const { user, error } = await requireConsentedUser()
  if (error || !user) return error

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid-json' }, { status: 400, headers: HEADERS })
  }
  const rawIds = (body as { completedCourseIds?: unknown })?.completedCourseIds
  if (!Array.isArray(rawIds) || rawIds.length > MAX_IDS || rawIds.some((id) => typeof id !== 'string')) {
    return NextResponse.json({ error: 'invalid-completed-course-ids' }, { status: 400, headers: HEADERS })
  }
  const open = new Set(openCourseIds())
  const completedCourseIds = [...new Set(rawIds as string[])]
    .filter((id) => open.has(id) && !COMPLETION_EXCEPTION_IDS.has(id))
    .sort()

  if (completedCourseIds.length > 0) {
    const admin = createAdminClient()
    const { error: writeError } = await admin.from('progress_records').upsert(
      completedCourseIds.map((lessonId) => ({
        user_id: user.id,
        lesson_id: lessonId,
        status: 'completed',
        stars: 0,
      })),
      { onConflict: 'user_id,lesson_id', ignoreDuplicates: true },
    )
    if (writeError) {
      return NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS })
    }
  }
  return NextResponse.json({ ok: true, completedCourseIds }, { headers: HEADERS })
}
