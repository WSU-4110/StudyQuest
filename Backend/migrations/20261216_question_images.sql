-- Pictures on study set questions.
-- Run after 20261207_study_sets_tables.sql. Safe to run more than once.
--
-- Pictures live in the public question-images Storage bucket, under a folder
-- named after the uploader's auth user id. A card stores the file's path in
-- study_questions.image_path. File names are random UUIDs, so a picture can
-- only be found through a set that shows it.

begin;

alter table public.study_questions
  add column if not exists image_path text;

alter table public.study_questions
  drop constraint if exists study_questions_image_path_length;

alter table public.study_questions
  add constraint study_questions_image_path_length
  check (image_path is null or length(image_path) between 1 and 300);

-- Turns a card from the app ({ type, question, answer, options,
-- correctIndexes, imagePath }) into a study_questions row for p_set_id.
create or replace function public.study_question_from_card(
  p_set_id uuid,
  p_position integer,
  p_card jsonb
)
returns public.study_questions
language plpgsql
set search_path = ''
as $$
declare
  v_row public.study_questions;
  v_type text := coalesce(nullif(p_card->>'type', ''), 'short_answer');
begin
  v_row.id := gen_random_uuid();
  v_row.study_set_id := p_set_id;
  v_row.position := p_position;
  v_row.type := v_type;
  v_row.question := coalesce(p_card->>'question', '');
  v_row.image_path := nullif(trim(coalesce(p_card->>'imagePath', '')), '');

  if v_type = 'multiple_choice' then
    v_row.options := array(
      select jsonb_array_elements_text(coalesce(p_card->'options', '[]'))
    );
    v_row.correct_indexes := case
      when jsonb_typeof(p_card->'correctIndexes') = 'array' then array(
        select x::integer
        from jsonb_array_elements_text(p_card->'correctIndexes') as x
      )
      when jsonb_typeof(p_card->'correctIndex') = 'number'
        then array[(p_card->>'correctIndex')::integer]
      else array[0]
    end;
  elsif v_type = 'true_false' then
    v_row.answer := to_jsonb(coalesce((p_card->>'answer')::boolean, false));
  else
    v_row.answer := to_jsonb(coalesce(p_card->>'answer', ''));
  end if;

  return v_row;
end;
$$;

-- Copies a set you can see into your own library as a new private set.
-- The copy points at the same picture files as the original.
create or replace function public.clone_study_set(p_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_source public.study_sets;
  v_new_id uuid := gen_random_uuid();
begin
  if v_uid is null then
    raise exception 'You must be signed in to clone study sets.';
  end if;

  -- Row-level security hides sets the caller isn't allowed to see.
  select * into v_source from public.study_sets where id = p_id;
  if not found then
    raise exception 'That study set doesn''t exist or isn''t shared with you.';
  end if;

  insert into public.study_sets (
    id, title, subject, tags, visibility, cloned_from
  )
  values (
    v_new_id, v_source.title, v_source.subject, v_source.tags, 'private',
    v_source.id
  );

  insert into public.study_questions (
    study_set_id, position, type, question, answer, options, correct_indexes,
    image_path
  )
  select v_new_id, q.position, q.type, q.question, q.answer, q.options,
         q.correct_indexes, q.image_path
  from public.study_questions as q
  where q.study_set_id = p_id;

  return v_new_id;
end;
$$;

revoke all on function public.clone_study_set(uuid) from public, anon;
grant execute on function public.clone_study_set(uuid) to authenticated;

-- The app resizes pictures to JPEGs under 2 MB before uploading.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'question-images',
  'question-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Signed-in users may upload into their own folder only. Reading needs no
-- policy because the bucket is public. Files are never deleted by the app,
-- since cloned sets share them with the original.
drop policy if exists question_images_insert_own on storage.objects;
create policy question_images_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'question-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

commit;
