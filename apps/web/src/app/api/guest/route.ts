import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import {
  GUEST_PAYLOAD_MAX_BYTES,
  parseGuestSnapshotPayload,
} from '@/features/progress/guest-snapshot-payload'
import { normalizeProjectSnapshots } from '@/features/progress/project-snapshot'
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
  const existingGuestId = cookieStore.get('kc_guest_id')?.value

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
    // OPS-106: union-merge with the stored snapshot so a concurrent or
    // out-of-order upload (another tab, a delayed retry) can never
    // shrink the completed set. Completions/badges/cards only grow;
    // project snapshots keep the newest per lesson; onboarding keeps
    // the newest non-null values.
    const { data: existing } = await admin
      .from('guest_snapshots')
      .select('onboarding, progress')
      .eq('guest_id', guestId)
      .maybeSingle()
    const stored = (existing ?? {}) as {
      onboarding?: { ageBand?: unknown; recommendedLevel?: unknown }
      progress?: {
        completedLessonIds?: unknown
        badgeIds?: unknown
        cardIds?: unknown
        projectSnapshots?: unknown
      }
    }
    const storedIds = (value: unknown): string[] =>
      Array.isArray(value)
        ? value.filter((id): id is string => typeof id === 'string')
        : []
    const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
    const storedSnapshots = Array.isArray(stored.progress?.projectSnapshots)
      ? (stored.progress.projectSnapshots as Array<{
          lessonId: string
          updatedAt: string
          blocks: Array<{ type: string; line?: string }>
        }>).filter(
          (snap) =>
            snap && typeof snap.lessonId === 'string' &&
            typeof snap.updatedAt === 'string' && Array.isArray(snap.blocks),
        )
      : []
    const onboarding = {
      ageBand:
        parsed.payload.onboarding.ageBand ??
        (typeof stored.onboarding?.ageBand === 'string'
          ? stored.onboarding.ageBand
          : null),
      recommendedLevel:
        parsed.payload.onboarding.recommendedLevel ??
        (typeof stored.onboarding?.recommendedLevel === 'string'
          ? stored.onboarding.recommendedLevel
          : null),
    }
    const progress = {
      completedLessonIds: union(
        storedIds(stored.progress?.completedLessonIds),
        parsed.payload.progress.completedLessonIds,
      ),
      badgeIds: union(
        storedIds(stored.progress?.badgeIds),
        parsed.payload.progress.badgeIds,
      ),
      cardIds: union(
        storedIds(stored.progress?.cardIds),
        parsed.payload.progress.cardIds,
      ),
      projectSnapshots: normalizeProjectSnapshots([
        ...storedSnapshots,
        ...parsed.payload.progress.projectSnapshots,
      ]),
    }
    const { error } = await admin.from('guest_snapshots').upsert({
      guest_id: guestId,
      onboarding,
      progress,
      // Retention clock (see migration 202610220011): refreshed on every sync.
      updated_at: new Date().toISOString(),
    })
    if (error) {
      return NextResponse.json({ error: 'sync-failed' }, { status: 502 })
    }
    synced = true
  }

  const response = NextResponse.json({ guestId, synced })

  if (!existingGuestId) {
    response.cookies.set('kc_guest_id', guestId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })
  }

  return response
}
