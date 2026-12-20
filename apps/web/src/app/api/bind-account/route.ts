import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { mergeGuestSnapshot } from '@/features/progress/merge-guest-snapshot'
import { createAdminClient } from '@/lib/supabase/admin'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient()
  const admin = createAdminClient()
  const cookieStore = await cookies()
  const guestId = cookieStore.get('kc_guest_id')?.value
  const { data: authData } = await supabase.auth.getUser()
  const user = authData.user
  const body = await request.json()

  if (!guestId || !user) {
    return NextResponse.json({ error: 'missing-session' }, { status: 400 })
  }

  // OPS-106: when the client names the guest identity it confirmed
  // before sign-in, it must still match the guest cookie; a switch in
  // between must not merge another guest's snapshot into this account.
  if (
    body?.expectedGuestOwner !== undefined &&
    body.expectedGuestOwner !== `guest:${guestId}`
  ) {
    return NextResponse.json({ error: 'owner-mismatch' }, { status: 409 })
  }

  const { data: guestSnapshot } = await admin
    .from('guest_snapshots')
    .select('*')
    .eq('guest_id', guestId)
    .single()

  if (!guestSnapshot) {
    return NextResponse.json(
      { error: 'missing-guest-snapshot' },
      { status: 404 },
    )
  }

  const merged = mergeGuestSnapshot({
    snapshot: {
      onboarding: guestSnapshot.onboarding,
      progress: guestSnapshot.progress,
    },
  })

  await admin.from('child_profiles').upsert({
    user_id: user.id,
    display_name: body.displayName,
    age_band: merged.childProfile.ageBand,
    recommended_start_level: merged.childProfile.recommendedStartLevel,
  })

  if (merged.progressRecords.length > 0) {
    // OPS-106: repeat binding must never downgrade stars already on
    // the account (e.g. a higher value from real play or a previous
    // merge). Keep max(existing, merged) per lesson.
    const { data: existingRecords } = await admin
      .from('progress_records')
      .select('lesson_id, stars')
      .eq('user_id', user.id)
      .in(
        'lesson_id',
        merged.progressRecords.map((record) => record.lessonId),
      )
    const existingStars = new Map(
      (existingRecords ?? []).map((record) => [
        record.lesson_id as string,
        typeof record.stars === 'number' ? record.stars : 0,
      ]),
    )
    await admin.from('progress_records').upsert(
      merged.progressRecords.map((record) => ({
        user_id: user.id,
        lesson_id: record.lessonId,
        status: record.status,
        stars: Math.max(record.stars, existingStars.get(record.lessonId) ?? 0),
      })),
      {
        onConflict: 'user_id,lesson_id',
      },
    )
  }

  if (merged.badgeRecords.length > 0) {
    await admin.from('badge_records').upsert(
      merged.badgeRecords.map((record) => ({
        user_id: user.id,
        badge_type: record.badgeType,
      })),
      {
        onConflict: 'user_id,badge_type',
      },
    )
  }

  if (merged.cardRecords.length > 0) {
    await admin.from('card_records').upsert(
      merged.cardRecords.map((record) => ({
        user_id: user.id,
        card_definition_id: record.cardDefinitionId,
        source_type: record.sourceType,
      })),
      {
        onConflict: 'user_id,card_definition_id,source_type',
      },
    )
  }

  if (merged.projectSnapshots.length > 0) {
    await admin.from('project_snapshots').upsert(
      merged.projectSnapshots.map((snapshot) => ({
        owner_guest_id: guestId,
        owner_user_id: user.id,
        lesson_id: snapshot.lessonId,
        snapshot: {
          blocks: snapshot.blocks,
        },
        updated_at: snapshot.updatedAt,
      })),
      {
        onConflict: 'owner_user_id,lesson_id',
      },
    )
  }

  return NextResponse.json({ ok: true })
}
