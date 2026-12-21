-- Several pictures on a study set question, each with the text read from it
-- and the page image and box it was cropped from, so it can be re-cropped.
-- Run after 20261216_question_images.sql. Safe to run more than once.
--
-- image_path keeps the first picture's path, so older code still shows it.

begin;

alter table public.study_questions
  add column if not exists images jsonb;

alter table public.study_questions
  drop constraint if exists study_questions_images_shape;

alter table public.study_questions
  add constraint study_questions_images_shape check (
    images is null
    or (
      jsonb_typeof(images) = 'array'
      and jsonb_array_length(images) between 1 and 4
      and length(images::text) <= 40000
    )
  );

-- The pictures on a card from the app, cleaned: at most 4, each with a path
-- and optionally the kind of content, the text read from it, and the page
-- image and box it was cropped from. Null when there are none.
create or replace function public.study_question_images(p_card jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when count(*) = 0 then null else jsonb_agg(kept.image order by kept.ord) end
  from (
    select x.ord, jsonb_strip_nulls(jsonb_build_object(
      'path', trim(x.e->>'path'),
      'kind', left(x.e->>'kind', 40),
      'text', left(x.e->>'text', 4000),
      'source', case
        when jsonb_typeof(x.e->'source') = 'object'
          and length(trim(coalesce(x.e->'source'->>'path', ''))) between 1 and 300
          and jsonb_typeof(x.e->'source'->'box') = 'array'
          and jsonb_array_length(x.e->'source'->'box') = 4
          and (
            select bool_and(jsonb_typeof(b) = 'number')
            from jsonb_array_elements(x.e->'source'->'box') as b
          )
        then jsonb_strip_nulls(jsonb_build_object(
          'path', trim(x.e->'source'->>'path'),
          'box', x.e->'source'->'box',
          'page', case
            when jsonb_typeof(x.e->'source'->'page') = 'number' then x.e->'source'->'page'
          end
        ))
      end
    )) as image
    from jsonb_array_elements(
      case when jsonb_typeof(p_card->'images') = 'array' then p_card->'images' else '[]'::jsonb end
    ) with ordinality as x(e, ord)
    where jsonb_typeof(x.e) = 'object'
      and length(trim(coalesce(x.e->>'path', ''))) between 1 and 300
    order by x.ord
    limit 4
  ) as kept;
$$;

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
  v_row.images := public.study_question_images(p_card);
  v_row.image_path := coalesce(
    v_row.images->0->>'path',
    nullif(trim(coalesce(p_card->>'imagePath', '')), '')
  );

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
    image_path, images
  )
  select v_new_id, q.position, q.type, q.question, q.answer, q.options,
         q.correct_indexes, q.image_path, q.images
  from public.study_questions as q
  where q.study_set_id = p_id;

  return v_new_id;
end;
$$;

revoke all on function public.clone_study_set(uuid) from public, anon;
grant execute on function public.clone_study_set(uuid) to authenticated;

commit;
