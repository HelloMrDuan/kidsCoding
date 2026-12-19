import { NextResponse } from 'next/server'

import { hasSupabaseEnv } from '@/lib/env'
import { createServerSupabaseClient } from '@/lib/supabase/server'

// CLOUD-105 + OPS-103 F-02: guardian consent records for children's
// private works and learning-progress sync. Scopes are fixed server-side,
// never caller-supplied:
// - `cloud-drafts`: cloud storage of the child's works (original scope).
// - `cloud-progress`: learning-progress (completion) sync across devices.
// The consent UI states both scopes explicitly before granting. A legacy
// works-only grant is NOT silently widened: progress sync stays off until
// the guardian confirms the expanded scope, and works storage keeps
// working under the original grant either way.
export const runtime = 'nodejs'
const HEADERS = { 'Cache-Control': 'private, no-store' }
const WORKS_SCOPE = 'cloud-drafts'
const PROGRESS_SCOPE = 'cloud-progress'
const SCOPES = [WORKS_SCOPE, PROGRESS_SCOPE]

export async function GET() {
  if (!hasSupabaseEnv()) return NextResponse.json({ error: 'cloud-sync-not-configured' }, { status: 503, headers: HEADERS })
  const client = await createServerSupabaseClient()
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'authentication-required' }, { status: 401, headers: HEADERS })
  const { data, error } = await client.from('guardian_consents')
    .select('scope,granted_at')
    .eq('user_id', user.id).in('scope', SCOPES)
  if (error) return NextResponse.json({ error: 'cloud-draft-storage-unavailable' }, { status: 503, headers: HEADERS })
  const rows = data ?? []
  const works = rows.find((row) => row.scope === WORKS_SCOPE)
  const progress = rows.find((row) => row.scope === PROGRESS_SCOPE)
  return NextResponse.json({
    granted: Boolean(works),
    grantedAt: works?.granted_at ?? null,
    progressGranted: Boolean(progress),
    progressGrantedAt: progress?.granted_at ?? null,
  }, { headers: HEADERS })
}

export async function POST(request: Request) {
  if (!hasSupabaseEnv()) return NextResponse.json({ error: 'cloud-sync-not-configured' }, { status: 503, headers: HEADERS })
  // Same-origin, authenticated mutation. No anonymous consent or user-supplied user ids.
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'cross-site-request' }, { status: 403, headers: HEADERS })
  }
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'cross-origin-request' }, { status: 403, headers: HEADERS })
  }
  const client = await createServerSupabaseClient()
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'authentication-required' }, { status: 401, headers: HEADERS })
  const grantedAt = new Date().toISOString()
  // The guardian confirmed the explicitly stated scope (cloud works +
  // learning-progress sync); both server-fixed scopes are recorded.
  const { error } = await client.from('guardian_consents').upsert(
    SCOPES.map((scope) => ({ user_id: user.id, scope, granted_at: grantedAt })),
    { onConflict: 'user_id,scope' },
  )
  if (error) return NextResponse.json({ error: 'cloud-draft-storage-unavailable' }, { status: 503, headers: HEADERS })
  return NextResponse.json(
    { granted: true, grantedAt, progressGranted: true, progressGrantedAt: grantedAt },
    { headers: HEADERS },
  )
}
