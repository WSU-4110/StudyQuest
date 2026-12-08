-- Study set discovery (extends FR-19), part 2 of 2: copy existing sets out of
-- the JSON blob.
--
-- Run 20261207_study_sets_tables.sql first. Run this as the database owner
-- (the Supabase SQL editor does), since it reads every user's sets.
--
-- For every user, each set in studysets.sets becomes one study_sets row with
-- the same id, so saved game and quiz attempts (game_attempts.study_set_id)
-- still point at it, and each card becomes one study_questions row in the
-- same order. Every migrated set starts private.
--
-- Safe to run more than once: sets that were already copied are skipped.
-- The blob is only read, never changed, so the old data stays as a backup.
-- A blob row that no user points at can't be given an owner and is skipped.

begin;

with blob_sets as (
  select
    u.auth_user_id as owner_id,
    e.value as set_json
  from public.users as u
  join public.studysets as b on b.studysets_id = u.studysets_id
  cross join lateral json_array_elements(
    case when json_typeof(b.sets) = 'array' then b.sets else '[]'::json end
  ) as e(value)
  where (e.value->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
),
inserted as (
  insert into public.study_sets (
    id, owner_id, title, visibility, created_at, updated_at
  )
  select
    (set_json->>'id')::uuid,
    owner_id,
    coalesce(nullif(trim(set_json->>'title'), ''), 'Untitled set'),
    'private',
    coalesce((set_json->>'createdAt')::timestamptz, now()),
    (set_json->>'updatedAt')::timestamptz
  from blob_sets
  on conflict (id) do nothing
  returning id
)
insert into public.study_questions
select (public.study_question_from_card(
          (b.set_json->>'id')::uuid,
          (c.ord - 1)::integer,
          c.card::jsonb
        )).*
from blob_sets as b
join inserted as i on i.id = (b.set_json->>'id')::uuid
cross join lateral json_array_elements(
  case when json_typeof(b.set_json->'cards') = 'array'
    then b.set_json->'cards' else '[]'::json end
) with ordinality as c(card, ord);

-- Count the games and quizzes already played on each migrated set.
update public.study_sets as s
set play_count = counts.plays
from (
  select a.study_set_id, count(*)::integer as plays
  from public.game_attempts as a
  group by a.study_set_id
) as counts
where counts.study_set_id = s.id::text;

commit;

-- Check the result: every number in a row should match.
select
  (select coalesce(sum(json_array_length(b.sets)), 0)
   from public.users as u
   join public.studysets as b on b.studysets_id = u.studysets_id
   where json_typeof(b.sets) = 'array') as sets_in_blob,
  (select count(*) from public.study_sets) as sets_in_table,
  (select coalesce(sum(json_array_length(e->'cards')), 0)
   from public.users as u
   join public.studysets as b on b.studysets_id = u.studysets_id
   cross join lateral json_array_elements(b.sets) as e
   where json_typeof(b.sets) = 'array'
     and json_typeof(e->'cards') = 'array') as cards_in_blob,
  (select count(*) from public.study_questions) as questions_in_table,
  (select count(*) from public.studysets as b
   where not exists (
     select 1 from public.users as u where u.studysets_id = b.studysets_id
   )) as blob_rows_without_a_user;
