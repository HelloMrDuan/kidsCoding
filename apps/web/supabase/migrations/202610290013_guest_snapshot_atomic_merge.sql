-- OPS-107: atomic guest snapshot merge.
--
-- The /api/guest route previously read the stored snapshot, union-merged
-- in application code, then upserted. Two concurrent same-guest uploads
-- could both read the same base row and the later upsert silently lost
-- the other request's completions (both returned HTTP 200).
--
-- merge_guest_snapshot performs the whole read-merge-write inside one
-- database transaction: the placeholder insert makes concurrent first
-- uploads for a new guest wait on the primary-key conflict, then
-- SELECT ... FOR UPDATE serializes merges on the row lock. A failed
-- read raises and aborts the transaction, so an empty snapshot can
-- never overwrite stored progress. Merge semantics are unchanged from
-- OPS-106: completed/badge/card ids only grow (union), project
-- snapshots keep the newest per lesson, onboarding keeps the newest
-- non-null values. guest_snapshots stays service-role only (011);
-- this function is executable by service_role alone.

create or replace function public.merge_guest_snapshot(
  p_guest_id uuid,
  p_onboarding jsonb,
  p_progress jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  stored_onboarding jsonb;
  stored_progress jsonb;
  merged_onboarding jsonb;
  merged_progress jsonb;
begin
  if p_guest_id is null
     or jsonb_typeof(p_onboarding) <> 'object'
     or jsonb_typeof(p_progress) <> 'object' then
    raise exception 'merge_guest_snapshot: invalid arguments';
  end if;

  -- Create the row if absent; a concurrent first upload for the same
  -- guest blocks here until this transaction commits, then merges
  -- against the committed row instead of a stale empty base.
  insert into public.guest_snapshots (guest_id, onboarding, progress, updated_at)
  values (p_guest_id, '{}'::jsonb, '{}'::jsonb, timezone('utc', now()))
  on conflict (guest_id) do nothing;

  -- Row lock: concurrent merges for this guest serialize here.
  select onboarding, progress
    into stored_onboarding, stored_progress
    from public.guest_snapshots
   where guest_id = p_guest_id
     for update;

  merged_onboarding := jsonb_build_object(
    'ageBand', case
      when jsonb_typeof(p_onboarding -> 'ageBand') = 'string'
        then p_onboarding -> 'ageBand'
      when jsonb_typeof(stored_onboarding -> 'ageBand') = 'string'
        then stored_onboarding -> 'ageBand'
      else 'null'::jsonb
    end,
    'recommendedLevel', case
      when jsonb_typeof(p_onboarding -> 'recommendedLevel') = 'string'
        then p_onboarding -> 'recommendedLevel'
      when jsonb_typeof(stored_onboarding -> 'recommendedLevel') = 'string'
        then stored_onboarding -> 'recommendedLevel'
      else 'null'::jsonb
    end
  );

  with id_union as (
    select key, coalesce(jsonb_agg(value order by first_seen), '[]'::jsonb) as ids
      from (
        select key, value, min(seen) as first_seen
          from (
            select k.key, elem.value, elem.ordinality as seen
              from (values ('completedLessonIds'), ('badgeIds'), ('cardIds')) as k(key)
              cross join lateral jsonb_array_elements_text(
                case when jsonb_typeof(stored_progress -> k.key) = 'array'
                     then stored_progress -> k.key else '[]'::jsonb end
              ) with ordinality as elem(value, ordinality)
            union all
            select k.key, elem.value, 1000000 + elem.ordinality
              from (values ('completedLessonIds'), ('badgeIds'), ('cardIds')) as k(key)
              cross join lateral jsonb_array_elements_text(
                case when jsonb_typeof(p_progress -> k.key) = 'array'
                     then p_progress -> k.key else '[]'::jsonb end
              ) with ordinality as elem(value, ordinality)
          ) all_ids
         group by key, value
      ) deduped
     group by key
  ),
  snapshots as (
    select coalesce(jsonb_agg(snap order by lesson_id), '[]'::jsonb) as items
      from (
        select distinct on (snap ->> 'lessonId')
               snap, snap ->> 'lessonId' as lesson_id
          from (
            select value as snap, 0 as source
              from jsonb_array_elements(
                case when jsonb_typeof(stored_progress -> 'projectSnapshots') = 'array'
                     then stored_progress -> 'projectSnapshots' else '[]'::jsonb end)
            union all
            select value as snap, 1 as source
              from jsonb_array_elements(
                case when jsonb_typeof(p_progress -> 'projectSnapshots') = 'array'
                     then p_progress -> 'projectSnapshots' else '[]'::jsonb end)
          ) all_snaps
         where jsonb_typeof(snap -> 'lessonId') = 'string'
           and jsonb_typeof(snap -> 'updatedAt') = 'string'
           and jsonb_typeof(snap -> 'blocks') = 'array'
         order by snap ->> 'lessonId', snap ->> 'updatedAt' desc, source asc
      ) newest
  )
  select jsonb_build_object(
           'completedLessonIds', coalesce((select ids from id_union where key = 'completedLessonIds'), '[]'::jsonb),
           'badgeIds', coalesce((select ids from id_union where key = 'badgeIds'), '[]'::jsonb),
           'cardIds', coalesce((select ids from id_union where key = 'cardIds'), '[]'::jsonb),
           'projectSnapshots', (select items from snapshots)
         )
    into merged_progress;

  update public.guest_snapshots
     set onboarding = merged_onboarding,
         progress = merged_progress,
         -- Retention clock (see migration 202610220011): refreshed on every sync.
         updated_at = timezone('utc', now())
   where guest_id = p_guest_id;
end;
$$;

revoke all on function public.merge_guest_snapshot(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.merge_guest_snapshot(uuid, jsonb, jsonb)
  to service_role;
