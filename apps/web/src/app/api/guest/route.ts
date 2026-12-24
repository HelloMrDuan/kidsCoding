import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import {
  GUEST_COOKIE_NAME,
  GUEST_COOKIE_OPTIONS,
  guestCookieSecure,
  isValidGuestId,
} from '@/features/lessons/guest-cookie'
import {
  GUEST_PAYLOAD_MAX_BYTES,
  parseGuestSnapshotPayload,
} from '@/features/progress/guest-snapshot-payload'
import { hasSupabaseEnv } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * TQ-013: guest progress upload. Size-capped (413), whitelisted and type-checked
 * (400). Only ids are stored — no assessment answers, no names, no free text.
 * `guest_snapshots` is service-role only (RLS on, no anon/authenticated policy),
 * so this route must keep using the admin client.
 */
export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get('content-length') ?? '0')
  if (declaredLength > GUEST_PAYLOAD_MAX_BYTES) {
    return NextResponse.json({ error: 'payload-too-large' }, { status: 413 })
  }

  const raw = await request.text()
  if (new TextEncoder().encode(raw).byteLength > GUEST_PAYLOAD_MAX_BYTES) {
    return NextResponse.json({ error: 'payload-too-large' }, { status: 413 })
  }

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'invalid-json' }, { status: 400 })
  }

  const parsed = parseGuestSnapshotPayload(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  const cookieStore = await cookies()
  const rawGuestId = cookieStore.get(GUEST_COOKIE_NAME)?.value
  // OPS-108: a malformed guest cookie is not an identity; treat it as
  // absent so a fresh valid id is minted and persisted below.
  const existingGuestId = isValidGuestId(rawGuestId) ? rawGuestId : undefined

  // OPS-106: when the client names the guest identity its snapshot
  // belongs to, it must match the httpOnly guest cookie exactly. A
  // stale callback after an identity switch (or a request with no
  // guest cookie at all) is refused instead of writing the snapshot
  // under whatever identity the cookie now holds. The expected owner
  // is never an authorization source — the cookie remains the identity.
  const expectedGuestOwner = (body as { expectedGuestOwner?: unknown })
    .expectedGuestOwner
  if (expectedGuestOwner !== undefined) {
    if (
      typeof expectedGuestOwner !== 'string' ||
      !existingGuestId ||
      expectedGuestOwner !== `guest:${existingGuestId}`
    ) {
      return NextResponse.json({ error: 'owner-mismatch' }, { status: 409 })
    }
  }

  const guestId = existingGuestId ?? crypto.randomUUID()
  let synced = false

  if (hasSupabaseEnv()) {
    const admin = createAdminClient()
    // OPS-107: the read-merge-write is one database transaction
    // (migration 202610290013). The RPC locks the guest row, so two
    // concurrent same-guest uploads serialize and union-merge instead
    // of the later upsert losing the other's completions; a database
    // read failure aborts the transaction rather than merging against
    // an empty snapshot. Completions/badges/cards only grow; project
    // snapshots keep the newest per lesson; onboarding keeps the
    // newest non-null values.
    const { error } = await admin.rpc('merge_guest_snapshot', {
      p_guest_id: guestId,
      p_onboarding: parsed.payload.onboarding,
      p_progress: parsed.payload.progress,
    })
    if (error) {
      return NextResponse.json({ error: 'sync-failed' }, { status: 502 })
    }
    synced = true
  }

  const response = NextResponse.json({ guestId, synced })

  if (!existingGuestId) {
    response.cookies.set(GUEST_COOKIE_NAME, guestId, {
      ...GUEST_COOKIE_OPTIONS,
      // OPS-108: Secure follows the actual protocol, not NODE_ENV;
      // over plain http a Secure cookie is never sent back.
      secure: guestCookieSecure(request),
    })
  }

  return response
}
