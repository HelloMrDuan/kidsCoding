import { NextResponse } from 'next/server'

import { COMPLETION_EXCEPTION_IDS, openCourseIds } from '@/features/progress/course-completion'
import { hasSupabaseEnv } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'
import { createServerSupabaseClient } from '@/lib/supabase/server'

/**
 * OPS-103: cloud sync for the unified completion registry.
 *
 * - Authenticated session only; the user id always comes from the session,
 *   never from the request (no cross-account writes/reads).
 * - F-01: GET and POST must carry the client's expected owner. It is
 *   compared with the real session identity and a mismatch is rejected
 *   (409) before any read/write, so a request started under account A
 *   cannot land under account B after a switch or during sign-out. The
 *   expected owner is a consistency check only, never authorization.
 * - F-02: guardian consent must explicitly cover learning-progress sync
 *   (scope `cloud-progress`). A legacy works-only grant (`cloud-drafts`)
 *   does not authorize progress sync and is never silently widened.
 * - Only real open-course ids are stored; the G2-U2-L02 exception and any
 *   unknown id are dropped, never recorded as completed.
 * - F-05: writes only ever upgrade. A new lesson is inserted completed;
 *   an existing `in_progress` row is upgraded to `completed` in place,
 *   preserving stars and every other field; an existing `completed` row
 *   is left untouched. Repeating a sync is idempotent and a stale device
 *   can never overwrite or lower an existing result.
 * - Writes go through the service-role client because progress_records is
 *   owner-read-only under RLS (child privacy hardening).
 */
export const runtime = 'nodejs'
const HEADERS = { 'Cache-Control': 'private, no-store' }
const CONSENT_SCOPE = 'cloud-progress'
const MAX_IDS = 512

type AuthedUser = { id: string }

async function requireUser(): Promise<
  { user: AuthedUser; client: Awaited<ReturnType<typeof createServerSupabaseClient>> } | { error: NextResponse }
> {
  if (!hasSupabaseEnv()) {
    return { error: NextResponse.json({ error: 'cloud-sync-not-configured' }, { status: 503, headers: HEADERS }) }
  }
  const client = await createServerSupabaseClient()
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user) {
    return { error: NextResponse.json({ error: 'authentication-required' }, { status: 401, headers: HEADERS }) }
  }
  return { user, client }
}

/** F-01: expected identity must be present and match the real session. */
function checkExpectedOwner(expectedOwner: unknown, user: AuthedUser): NextResponse | null {
  if (typeof expectedOwner !== 'string' || expectedOwner.length === 0) {
    return NextResponse.json({ error: 'expected-identity-required' }, { status: 400, headers: HEADERS })
  }
  if (expectedOwner !== `user:${user.id}`) {
    return NextResponse.json({ error: 'identity-mismatch' }, { status: 409, headers: HEADERS })
  }
  return null
}

async function requireProgressConsent(
  client: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  user: AuthedUser,
): Promise<NextResponse | null> {
  const { data: consent, error: consentError } = await client
    .from('guardian_consents')
    .select('granted_at')
    .eq('user_id', user.id)
    .eq('scope', CONSENT_SCOPE)
    .maybeSingle()
  if (consentError) {
    return NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS })
  }
  if (!consent) {
    return NextResponse.json({ error: 'guardian-consent-required' }, { status: 403, headers: HEADERS })
  }
  return null
}

export async function GET(request: Request) {
  const auth = await requireUser()
  if ('error' in auth) return auth.error
  const { user, client } = auth
  const mismatch = checkExpectedOwner(
    new URL(request.url).searchParams.get('expectedOwner'),
    user,
  )
  if (mismatch) return mismatch
  const consentError = await requireProgressConsent(client, user)
  if (consentError) return consentError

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
  return NextResponse.json(
    { owner: `user:${user.id}`, completedCourseIds },
    { headers: HEADERS },
  )
}

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'cross-site-request' }, { status: 403, headers: HEADERS })
  }
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'cross-origin-request' }, { status: 403, headers: HEADERS })
  }
  const auth = await requireUser()
  if ('error' in auth) return auth.error
  const { user, client } = auth

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid-json' }, { status: 400, headers: HEADERS })
  }
  const mismatch = checkExpectedOwner(
    (body as { expectedOwner?: unknown })?.expectedOwner,
    user,
  )
  if (mismatch) return mismatch
  const consentError = await requireProgressConsent(client, user)
  if (consentError) return consentError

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
    // F-05: read what already exists so the write can only upgrade.
    const { data: existing, error: existingError } = await admin
      .from('progress_records')
      .select('lesson_id,status')
      .eq('user_id', user.id)
      .in('lesson_id', completedCourseIds)
    if (existingError) {
      return NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS })
    }
    const existingStatus = new Map(
      (existing ?? []).map((row) => [row.lesson_id, row.status]),
    )
    const toInsert = completedCourseIds.filter((id) => !existingStatus.has(id))
    const toUpgrade = completedCourseIds.filter(
      (id) => existingStatus.get(id) === 'in_progress',
    )
    // Existing `completed` rows are deliberately untouched: stars and
    // every other field survive repeat syncs and stale devices.

    if (toInsert.length > 0) {
      const { error: insertError } = await admin.from('progress_records').upsert(
        toInsert.map((lessonId) => ({
          user_id: user.id,
          lesson_id: lessonId,
          status: 'completed',
          stars: 0,
        })),
        // A concurrent insert of the same lesson must not clobber it.
        { onConflict: 'user_id,lesson_id', ignoreDuplicates: true },
      )
      if (insertError) {
        return NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS })
      }
    }
    if (toUpgrade.length > 0) {
      // Only status changes; the status guard means a row completed in
      // the meantime (with its stars) is never rewritten or lowered.
      const { error: updateError } = await admin
        .from('progress_records')
        .update({ status: 'completed' })
        .eq('user_id', user.id)
        .eq('status', 'in_progress')
        .in('lesson_id', toUpgrade)
      if (updateError) {
        return NextResponse.json({ error: 'cloud-progress-storage-unavailable' }, { status: 503, headers: HEADERS })
      }
    }
  }
  return NextResponse.json(
    { ok: true, owner: `user:${user.id}`, completedCourseIds },
    { headers: HEADERS },
  )
}
