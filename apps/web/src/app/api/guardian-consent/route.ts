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
/**
 * Explicit consent-scope version. Version 1 (legacy pages, empty POST)
 * stated only cloud works storage, so it may grant `cloud-drafts` and
 * must never widen to `cloud-progress`. Version 2 is the first version
 * whose UI text explicitly includes learning-progress sync; granting
 * it requires the expected owner to match the real session, so a stale
 * page or an account switch cannot widen consent under another account.
 */
const CONSENT_SCOPE_VERSION = 2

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

  // Legacy pages POST an empty/absent body: that is scope version 1
  // (works only). Anything unparseable is treated the same fail-closed
  // way for widening purposes — it can never grant cloud-progress.
  let body: { expectedOwner?: unknown; consentScopeVersion?: unknown } = {}
  try {
    const parsed: unknown = await request.json()
    if (parsed && typeof parsed === 'object') body = parsed as typeof body
  } catch {
    body = {}
  }
  const version = body.consentScopeVersion
  if (version !== undefined && version !== 1 && version !== CONSENT_SCOPE_VERSION) {
    return NextResponse.json({ error: 'unsupported-consent-scope-version' }, { status: 400, headers: HEADERS })
  }
  // Expected owner, when supplied, must match the real session. It is a
  // consistency check only, never the authorization identity.
  if (body.expectedOwner !== undefined && body.expectedOwner !== `user:${user.id}`) {
    return NextResponse.json({ error: 'identity-mismatch' }, { status: 409, headers: HEADERS })
  }
  const widening = version === CONSENT_SCOPE_VERSION
  if (widening && body.expectedOwner === undefined) {
    return NextResponse.json({ error: 'expected-identity-required' }, { status: 400, headers: HEADERS })
  }

  const grantedAt = new Date().toISOString()
  const scopesToGrant = widening ? SCOPES : [WORKS_SCOPE]
  const { error } = await client.from('guardian_consents').upsert(
    scopesToGrant.map((scope) => ({ user_id: user.id, scope, granted_at: grantedAt })),
    { onConflict: 'user_id,scope' },
  )
  if (error) return NextResponse.json({ error: 'cloud-draft-storage-unavailable' }, { status: 503, headers: HEADERS })

  if (widening) {
    return NextResponse.json(
      {
        granted: true, grantedAt, progressGranted: true, progressGrantedAt: grantedAt,
        owner: `user:${user.id}`, consentScopeVersion: CONSENT_SCOPE_VERSION,
      },
      { headers: HEADERS },
    )
  }
  // Legacy grant: works consent recorded, progress scope untouched.
  // Report the pre-existing progress state truthfully instead of
  // claiming a widening that never happened.
  const { data: existing, error: readError } = await client.from('guardian_consents')
    .select('scope,granted_at')
    .eq('user_id', user.id).in('scope', SCOPES)
  if (readError) return NextResponse.json({ error: 'cloud-draft-storage-unavailable' }, { status: 503, headers: HEADERS })
  const progress = (existing ?? []).find((row) => row.scope === PROGRESS_SCOPE)
  return NextResponse.json(
    {
      granted: true, grantedAt,
      progressGranted: Boolean(progress),
      progressGrantedAt: progress?.granted_at ?? null,
      owner: `user:${user.id}`, consentScopeVersion: 1,
    },
    { headers: HEADERS },
  )
}
