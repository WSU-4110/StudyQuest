-- Study set discovery (extends FR-19), part 1 of 2: tables, security and
-- database functions.
--
-- Study sets used to live in one JSON array per user (studysets.sets). This
-- moves each set into its own row in study_sets and each card into its own
-- row in study_questions, so sets can be shared, searched and counted.
--
-- Run this file first, then 20261207_migrate_study_set_blobs.sql to copy the
-- existing sets across. Both files are safe to run more than once.
--
-- The old studysets table is left in place (and still created by
-- ensure_app_user) so nothing that reads it breaks, but the app no longer
-- writes study sets to it.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.study_sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  title text not null
    check (length(trim(title)) between 1 and 200),
  subject text
    check (subject is null or length(subject) <= 80),
  tags text[] not null default '{}'
    check (cardinality(tags) <= 10),
  visibility text not null default 'private'
    check (visibility in ('private', 'friends', 'public')),
  -- Finished games and practice quizzes on this set, by anyone. Kept up to
  -- date by the game_attempts trigger below; the app can't write it.
  play_count integer not null default 0 check (play_count >= 0),
  cloned_from uuid references public.study_sets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  -- Filled in by study_sets_set_search_vector.
  search_vector tsvector
);

create table if not exists public.study_questions (
  id uuid primary key default gen_random_uuid(),
  study_set_id uuid not null
    references public.study_sets(id) on delete cascade,
  position integer not null check (position >= 0),
  type text not null
    check (type in ('short_answer', 'multiple_choice', 'true_false')),
  question text not null,
  -- Short answer: a JSON string. True/false: a JSON boolean.
  -- Multiple choice: null (the answer is in correct_indexes).
  answer jsonb,
  options text[],
  correct_indexes integer[],
  unique (study_set_id, position),
  constraint study_questions_answer_matches_type check (
    (type = 'short_answer' and jsonb_typeof(answer) = 'string')
    or (type = 'true_false' and jsonb_typeof(answer) = 'boolean')
    or (type = 'multiple_choice'
        and cardinality(options) >= 2
        and cardinality(correct_indexes) >= 1)
  )
);

create index if not exists study_sets_owner_idx
  on public.study_sets (owner_id, created_at desc);
create index if not exists study_sets_public_newest_idx
  on public.study_sets (created_at desc) where visibility = 'public';
create index if not exists study_sets_public_played_idx
  on public.study_sets (play_count desc, created_at desc)
  where visibility = 'public';
create index if not exists study_sets_search_idx
  on public.study_sets using gin (search_vector);
create index if not exists study_sets_tags_idx
  on public.study_sets using gin (tags);
create index if not exists study_questions_set_idx
  on public.study_questions (study_set_id, position);

-- array_to_string isn't immutable, so the search vector is kept by a trigger
-- instead of a generated column. Title counts most, then subject, then tags.
create or replace function public.study_sets_set_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A')
    || setweight(to_tsvector('english', coalesce(new.subject, '')), 'B')
    || setweight(
         to_tsvector('english', array_to_string(coalesce(new.tags, '{}'), ' ')),
         'C'
       );
  return new;
end;
$$;

drop trigger if exists study_sets_search_vector on public.study_sets;
create trigger study_sets_search_vector
  before insert or update of title, subject, tags on public.study_sets
  for each row execute function public.study_sets_set_search_vector();

-- ---------------------------------------------------------------------------
-- Friends
-- ---------------------------------------------------------------------------

-- True when the signed-in user and p_owner are accepted friends. Friendships
-- link userdata ids, so this looks both users up in users first. If the
-- friendships table doesn't exist yet (it comes with the social feature),
-- nobody is a friend and friends-only sets stay visible to their owner only.
create or replace function public.is_friend_of(p_owner uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result boolean;
begin
  if auth.uid() is null or p_owner is null or p_owner = auth.uid() then
    return false;
  end if;

  if to_regclass('public.friendships') is null then
    return false;
  end if;

  execute $q$
    select exists (
      select 1
      from public.friendships as f
      join public.users as me on me.auth_user_id = auth.uid()
      join public.users as other on other.auth_user_id = $1
      where f.status = 'accepted'
        and (
          (f.requester = me.userdata_id and f.addressee = other.userdata_id)
          or (f.requester = other.userdata_id and f.addressee = me.userdata_id)
        )
    )
  $q$
  into v_result
  using p_owner;

  return coalesce(v_result, false);
end;
$$;

revoke all on function public.is_friend_of(uuid) from public, anon;
grant execute on function public.is_friend_of(uuid) to authenticated;

-- Who can see a set: its owner, anyone when it's public, and the owner's
-- friends when it's friends-only.
create or replace function public.can_view_study_set(
  p_owner uuid,
  p_visibility text
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.uid() is not null and (
    p_owner = auth.uid()
    or p_visibility = 'public'
    or (p_visibility = 'friends' and public.is_friend_of(p_owner))
  );
$$;

revoke all on function public.can_view_study_set(uuid, text) from public, anon;
grant execute on function public.can_view_study_set(uuid, text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.study_sets enable row level security;
alter table public.study_questions enable row level security;

revoke all on table public.study_sets from public, anon, authenticated;
revoke all on table public.study_questions from public, anon, authenticated;

-- play_count and search_vector aren't in these lists, so the app can read
-- them but never write them.
grant select, delete on table public.study_sets to authenticated;
grant insert (id, title, subject, tags, visibility, cloned_from,
              created_at, updated_at)
  on table public.study_sets to authenticated;
grant update (title, subject, tags, visibility, updated_at)
  on table public.study_sets to authenticated;

grant select, insert, update, delete
  on table public.study_questions to authenticated;

drop policy if exists study_sets_select_visible on public.study_sets;
create policy study_sets_select_visible on public.study_sets
  for select to authenticated
  using (public.can_view_study_set(owner_id, visibility));

drop policy if exists study_sets_insert_own on public.study_sets;
create policy study_sets_insert_own on public.study_sets
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists study_sets_update_own on public.study_sets;
create policy study_sets_update_own on public.study_sets
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists study_sets_delete_own on public.study_sets;
create policy study_sets_delete_own on public.study_sets
  for delete to authenticated
  using (owner_id = auth.uid());

drop policy if exists study_questions_select_visible on public.study_questions;
create policy study_questions_select_visible on public.study_questions
  for select to authenticated
  using (
    exists (
      select 1 from public.study_sets as s
      where s.id = study_set_id
        and public.can_view_study_set(s.owner_id, s.visibility)
    )
  );

drop policy if exists study_questions_write_own on public.study_questions;
create policy study_questions_write_own on public.study_questions
  for all to authenticated
  using (
    exists (
      select 1 from public.study_sets as s
      where s.id = study_set_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.study_sets as s
      where s.id = study_set_id and s.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Play count
-- ---------------------------------------------------------------------------

-- Every saved game or practice quiz counts as one play of its set, as long as
-- the player can see that set. study_set_id is text in game_attempts, so it
-- is compared as text and anything that isn't a set id is ignored.
create or replace function public.count_study_set_play()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.study_sets as s
  set play_count = s.play_count + 1
  where s.id::text = new.study_set_id
    and (
      s.owner_id = new.auth_user_id
      or s.visibility = 'public'
      or (s.visibility = 'friends' and public.is_friend_of(s.owner_id))
    );
  return new;
end;
$$;

revoke all on function public.count_study_set_play() from public, anon, authenticated;

drop trigger if exists game_attempts_count_play on public.game_attempts;
create trigger game_attempts_count_play
  after insert on public.game_attempts
  for each row execute function public.count_study_set_play();

-- ---------------------------------------------------------------------------
-- Saving, cloning and finding sets
-- ---------------------------------------------------------------------------

-- Turns a card from the app ({ type, question, answer, options,
-- correctIndexes }) into a study_questions row for p_set_id.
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

-- Creates or updates one of your sets and replaces its questions, all in one
-- transaction. Runs with the caller's rights, so row-level security decides
-- whether they may write the set.
create or replace function public.save_study_set(
  p_id uuid,
  p_title text,
  p_subject text,
  p_tags text[],
  p_visibility text,
  p_cards jsonb,
  p_created_at timestamptz default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tags text[];
begin
  if v_uid is null then
    raise exception 'You must be signed in to save study sets.';
  end if;

  if p_id is null then
    raise exception 'A study set id is required.';
  end if;

  if jsonb_typeof(coalesce(p_cards, '[]')) <> 'array' then
    raise exception 'Cards must be a list.';
  end if;

  -- Trim, drop blanks and duplicates (ignoring case), keep the first 10.
  select coalesce(array_agg(tag order by first_at), '{}')
  into v_tags
  from (
    select (array_agg(t order by ord))[1] as tag, min(ord) as first_at
    from unnest(coalesce(p_tags, '{}')) with ordinality as u(raw, ord),
      lateral (select left(trim(raw), 40) as t) as cleaned
    where t <> ''
    group by lower(t)
    order by min(ord)
    limit 10
  ) as kept;

  insert into public.study_sets (
    id, title, subject, tags, visibility, created_at
  )
  values (
    p_id,
    trim(p_title),
    nullif(trim(coalesce(p_subject, '')), ''),
    v_tags,
    coalesce(p_visibility, 'private'),
    coalesce(p_created_at, now())
  )
  on conflict (id) do update
  set title = excluded.title,
      subject = excluded.subject,
      tags = excluded.tags,
      visibility = excluded.visibility,
      updated_at = now()
  where public.study_sets.owner_id = v_uid;

  if not found then
    raise exception 'You can only edit your own study sets.';
  end if;

  delete from public.study_questions where study_set_id = p_id;

  insert into public.study_questions
  select (public.study_question_from_card(p_id, (c.ord - 1)::integer, c.card)).*
  from jsonb_array_elements(coalesce(p_cards, '[]')) with ordinality
    as c(card, ord);

  return p_id;
end;
$$;

revoke all on function public.save_study_set(
  uuid, text, text, text[], text, jsonb, timestamptz
) from public, anon;
grant execute on function public.save_study_set(
  uuid, text, text, text[], text, jsonb, timestamptz
) to authenticated;

-- Copies a set you can see into your own library as a new private set.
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
    study_set_id, position, type, question, answer, options, correct_indexes
  )
  select v_new_id, q.position, q.type, q.question, q.answer, q.options,
         q.correct_indexes
  from public.study_questions as q
  where q.study_set_id = p_id;

  return v_new_id;
end;
$$;

revoke all on function public.clone_study_set(uuid) from public, anon;
grant execute on function public.clone_study_set(uuid) to authenticated;

-- Searches public sets by title, subject or tag. Whole words go through
-- full-text search; partial words ("bio" for Biology) fall back to ilike.
-- p_sort is 'newest' or 'most_played'.
create or replace function public.discover_study_sets(
  p_query text default '',
  p_sort text default 'newest',
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (
  id uuid,
  title text,
  subject text,
  tags text[],
  creator text,
  question_count integer,
  play_count integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query text := trim(coalesce(p_query, ''));
  v_pattern text;
  v_tsquery tsquery;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to discover study sets.';
  end if;

  if p_sort is not null and p_sort not in ('newest', 'most_played') then
    raise exception 'Sort must be newest or most_played.';
  end if;

  -- Escape ilike wildcards so a search for "100%" means the text 100%.
  v_pattern := '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'),
                              '_', '\_') || '%';
  if v_query <> '' then
    v_tsquery := websearch_to_tsquery('english', v_query);
  end if;

  return query
  select
    s.id,
    s.title,
    s.subject,
    s.tags,
    coalesce(u.username::text, 'Unknown player'),
    (select count(*)::integer from public.study_questions as q
     where q.study_set_id = s.id),
    s.play_count,
    s.created_at
  from public.study_sets as s
  left join public.users as u on u.auth_user_id = s.owner_id
  where s.visibility = 'public'
    and (
      v_query = ''
      or (v_tsquery is not null and numnode(v_tsquery) > 0
          and s.search_vector @@ v_tsquery)
      or s.title ilike v_pattern
      or s.subject ilike v_pattern
      or exists (select 1 from unnest(s.tags) as t where t ilike v_pattern)
    )
  order by
    case when coalesce(p_sort, 'newest') = 'most_played'
      then s.play_count end desc nulls last,
    s.created_at desc,
    s.id
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function public.discover_study_sets(text, text, integer, integer)
  from public, anon;
grant execute on function public.discover_study_sets(text, text, integer, integer)
  to authenticated;

-- What the preview page shows for one set, or nothing when the signed-in
-- user isn't allowed to see it.
create or replace function public.get_study_set_preview(p_id uuid)
returns table (
  id uuid,
  title text,
  subject text,
  tags text[],
  visibility text,
  creator text,
  is_owner boolean,
  question_count integer,
  play_count integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.title,
    s.subject,
    s.tags,
    s.visibility,
    coalesce(u.username::text, 'Unknown player'),
    s.owner_id = auth.uid(),
    (select count(*)::integer from public.study_questions as q
     where q.study_set_id = s.id),
    s.play_count,
    s.created_at,
    s.updated_at
  from public.study_sets as s
  left join public.users as u on u.auth_user_id = s.owner_id
  where s.id = p_id
    and public.can_view_study_set(s.owner_id, s.visibility);
$$;

revoke all on function public.get_study_set_preview(uuid) from public, anon;
grant execute on function public.get_study_set_preview(uuid) to authenticated;
