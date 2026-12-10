drop function if exists public.ensure_app_user(text);
drop table if exists friendships;
drop table if exists users, userdata, studysets, currencycosmetics, quiz_attempts cascade;

--user data
create table userdata(
  userdata_id integer generated always as identity primary key,
  email varchar(50) not null unique,
  password varchar(50) not null
);

--user study sets
create table studysets(
  studysets_id integer generated always as identity primary key,
--making a temp variable to visualize an array of studyset objects, this will be created when we have JSON files and objects. all of these sets have questions that can be gameified
  sets json not null default '[]'
);

--user currency/cosmetics
create table currencycosmetics(
  currency_id integer generated always as identity primary key,
  currency integer not null default 0,
  xp integer not null default 0,
  level integer not null default 1,
--created a temp variable to visualize the array of cosmetic items. This will be created when we can make objects from JSON files
  locker json not null default '[]'
);

--quiz attempt table, this keeps track of user quiz data
create table quiz_attempts(
  quiz_id integer generated always as identity primary key,
  currQuiz integer not null default 0,
  prevQuiz integer not null default 0,
  currTot integer not null default 0,
  prevTot integer not null default 0,
  currDate timestamptz,
  prevDate timestamptz
);

--Mass User table, this holds all users
create table users(
  user_id integer generated always as identity primary key,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  username varchar(18) not null unique,
  userdata_id integer not null unique references userdata(userdata_id),
  studysets_id integer not null unique references studysets(studysets_id),
  currency_id integer not null unique references currencycosmetics(currency_id),
  quiz_id integer not null unique references quiz_attempts(quiz_id)
);

create unique index if not exists users_username_ci_uniq
  on public.users (lower(username));

-- Track completed activities that have received rewards.
-- A completion ID can only receive rewards once.
create table if not exists public.reward_completions (
  completion_id uuid primary key,
  auth_user_id uuid not null
    references auth.users(id) on delete cascade,
  activity_type text not null
    check (activity_type in ('quiz', 'game')),
  xp_awarded integer not null check (xp_awarded >= 0),
  currency_awarded integer not null check (currency_awarded >= 0),
  completed_at timestamptz not null default now()
);

create index if not exists reward_completions_user_idx
  on public.reward_completions(auth_user_id);

alter table public.reward_completions
  enable row level security;

revoke all on table public.reward_completions
  from public, anon, authenticated;

create table if not exists public.game_attempts (
  attempt_id uuid primary key,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  study_set_id text not null,
  study_set_title text not null,
  mode_id text not null,
  score integer not null,
  correct integer not null,
  total integer not null,
  missed_questions jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now(),
  constraint game_attempts_counts_valid
    check (correct >= 0 and total >= 0)
);

alter table public.game_attempts
  add column if not exists missed_questions jsonb not null default '[]'::jsonb;

alter table public.game_attempts enable row level security;

grant select, insert on public.game_attempts to authenticated;

drop policy if exists game_attempts_select_own on public.game_attempts;
create policy game_attempts_select_own on public.game_attempts
  for select to authenticated
  using (auth_user_id = auth.uid());

drop policy if exists game_attempts_insert_own on public.game_attempts;
create policy game_attempts_insert_own on public.game_attempts
  for insert to authenticated
  with check (auth_user_id = auth.uid());

-- everything together, one row per user
select
  u.user_id,
  u.username,
  u.auth_user_id,
  d.userdata_id,
  d.email,
  s.studysets_id,
  s.sets as studysets,
  c.currency_id,
  c.currency,
  c.xp,
  c.level,
  c.locker,
  q.currQuiz, 
  q.prevQuiz, 
  q.currDate, 
  q.prevDate, 
  q.currTot, 
  q.prevTot

from users u
join userdata d on d.userdata_id = u.userdata_id
join studysets s on s.studysets_id = u.studysets_id
join currencycosmetics c on c.currency_id = u.currency_id
join quiz_attempts q on q.quiz_id = u.quiz_id;

create or replace function public.record_quiz_result(
  p_correct integer,
  p_total integer
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_total <= 0 or p_correct < 0 or p_correct > p_total then
    raise exception 'Quiz results must have a valid correct count and total.';
  end if;

  update public.quiz_attempts q
  set
    prevquiz = case when q.currdate is null then q.prevquiz else q.currquiz end,
    prevtot = case when q.currdate is null then q.prevtot else q.currtot end,
    prevdate = case when q.currdate is null then q.prevdate else q.currdate end,
    currquiz = p_correct,
    currtot = p_total,
    currdate = now()
  from public.users u
  where u.quiz_id = q.quiz_id
    and u.auth_user_id = auth.uid();

  if not found then
    raise exception 'Could not find a quiz record for the signed-in user.';
  end if;
end;
$$;

grant execute on function public.record_quiz_result(integer, integer)
  to authenticated;

create or replace function public.ensure_app_user(p_username text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_username text;
  v_userdata_id integer;
  v_studysets_id integer;
  v_currency_id integer;
  v_quiz_id integer;
  v_existing_studysets_id integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select studysets_id
  into v_existing_studysets_id
  from users
  where auth_user_id = v_uid;

  if found then
    return v_existing_studysets_id;
  end if;

  select email into v_email from auth.users where id = v_uid;
  v_email := left(coalesce(nullif(v_email, ''), v_uid::text || '@users.local'), 50);

  v_username := regexp_replace(
    coalesce(nullif(trim(p_username), ''), split_part(v_email, '@', 1), 'user'),
    '[^a-zA-Z0-9_]',
    '',
    'g'
  );
  if v_username = '' then
    v_username := 'user';
  end if;
  v_username := left(v_username, 18);

  if exists (
    select 1
    from public.users as u
    where lower(u.username) = lower(v_username)
      and u.auth_user_id <> v_uid
  ) then
    raise exception 'That username is already taken. Please choose another one.';
  end if;

  select userdata_id into v_userdata_id from userdata where email = v_email;
  if not found then
    insert into userdata (email, password)
    values (v_email, 'auth')
    returning userdata_id into v_userdata_id;
  end if;

  insert into studysets default values
  returning studysets_id into v_studysets_id;

  insert into currencycosmetics default values
  returning currency_id into v_currency_id;

  insert into quiz_attempts default values
  returning quiz_id into v_quiz_id;

  insert into users (username, userdata_id, studysets_id, currency_id, quiz_id, auth_user_id)
  values (v_username, v_userdata_id, v_studysets_id, v_currency_id, v_quiz_id, v_uid);

  return v_studysets_id;
end;
$$;

grant execute on function public.ensure_app_user(text) to authenticated;

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select trim(coalesce(p_username, '')) ~ '^[A-Za-z0-9_]{1,18}$'
    and not exists (
      select 1
      from public.users as u
      where lower(u.username) = lower(trim(p_username))
    );
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

alter table users enable row level security;
alter table userdata enable row level security;
alter table studysets enable row level security;
alter table currencycosmetics enable row level security;
alter table quiz_attempts enable row level security;

alter table public.currencycosmetics
add column if not exists xp integer not null default 0;

drop policy if exists users_select_own on users;
drop policy if exists users_update_own on users;
create policy users_select_own on users
  for select using (auth_user_id = auth.uid());
create policy users_update_own on users
  for update using (auth_user_id = auth.uid());

drop policy if exists userdata_select_own on userdata;
drop policy if exists userdata_update_own on userdata;
create policy userdata_select_own on userdata
  for select using (
    userdata_id in (select userdata_id from users where auth_user_id = auth.uid())
  );
create policy userdata_update_own on userdata
  for update using (
    userdata_id in (select userdata_id from users where auth_user_id = auth.uid())
  );

drop policy if exists studysets_select_own on studysets;
drop policy if exists studysets_update_own on studysets;
create policy studysets_select_own on studysets
  for select using (
    studysets_id in (select studysets_id from users where auth_user_id = auth.uid())
  );
create policy studysets_update_own on studysets
  for update using (
    studysets_id in (select studysets_id from users where auth_user_id = auth.uid())
  )
  with check (
    studysets_id in (select studysets_id from users where auth_user_id = auth.uid())
  );

drop policy if exists currencycosmetics_select_own on currencycosmetics;
drop policy if exists currencycosmetics_update_own on currencycosmetics;
create policy currencycosmetics_select_own on currencycosmetics
  for select using (
    currency_id in (select currency_id from users where auth_user_id = auth.uid())
  );
-- No direct update policy: XP, currency, and level are managed by
-- database reward functions.
create policy quiz_attempts_select_own on quiz_attempts
  for select using (
    quiz_id in (select quiz_id from users where auth_user_id = auth.uid())
  );
create policy quiz_attempts_update_own on quiz_attempts
  for update using (
    quiz_id in (select quiz_id from users where auth_user_id = auth.uid())
  );

-- security definer so the client can't write currencycosmetics directly.
-- Caps must match Frontend/src/Game-Page/rewards.js.
create or replace function public.award_rewards(p_xp integer, p_currency integer)
returns table (xp integer, level integer, currency integer)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_max_xp constant integer := 500;
  v_max_currency constant integer := 100;
  v_xp_per_level constant integer := 500;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_xp is null or p_currency is null or p_xp < 0 or p_currency < 0 then
    raise exception 'Rewards must be zero or positive';
  end if;

  if p_xp > v_max_xp or p_currency > v_max_currency then
    raise exception 'Rewards exceed the per-game limit';
  end if;

  return query
  update currencycosmetics c
  set xp = c.xp + p_xp,
      currency = c.currency + p_currency,
      level = 1 + (c.xp + p_xp) / v_xp_per_level
  from users u
  where u.auth_user_id = v_uid
    and c.currency_id = u.currency_id
  returning c.xp, c.level, c.currency;

  if not found then
    raise exception 'No profile found for this user';
  end if;
end;
$$;

revoke execute on function public.award_rewards(integer, integer)
  from public, anon, authenticated;

-- Award XP and currency once per completion ID.
-- The frontend must provide a completion ID for each activity.
create or replace function public.award_activity_rewards(
  p_completion_id uuid,
  p_activity_type text,
  p_xp integer,
  p_currency integer
)
returns table (
  xp integer,
  level integer,
  currency integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_completion_id is null
     or p_activity_type is null
     or p_activity_type not in ('quiz', 'game') then
    raise exception 'Invalid activity';
  end if;

  if p_xp is null or p_currency is null
     or p_xp < 0 or p_currency < 0
     or p_xp > 500 or p_currency > 100 then
    raise exception 'Invalid reward amounts';
  end if;

  insert into public.reward_completions (
    completion_id,
    auth_user_id,
    activity_type,
    xp_awarded,
    currency_awarded
  )
  values (
    p_completion_id,
    v_uid,
    p_activity_type,
    p_xp,
    p_currency
  )
  on conflict (completion_id) do nothing;

  if not found then
    raise exception 'Rewards already claimed for this completion';
  end if;

  return query
  update public.currencycosmetics as c
  set xp = c.xp + p_xp,
      currency = c.currency + p_currency,
      level = 1 + (c.xp + p_xp) / 500
  from public.users as u
  where u.auth_user_id = v_uid
    and c.currency_id = u.currency_id
  returning c.xp, c.level, c.currency;

  if not found then
    raise exception 'No profile found for this user';
  end if;
end;
$$;

revoke all on function public.award_activity_rewards(
  uuid, text, integer, integer
) from public, anon;

grant execute on function public.award_activity_rewards(
  uuid, text, integer, integer
) to authenticated;

-- friendships AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
create table if not exists friendships(
  friends_id integer generated always as identity primary key,
  requester integer not null references userdata(userdata_id),
  addressee integer not null references userdata(userdata_id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  check (requester <> addressee)
);

create unique index if not exists friendships_pair_uniq
  on friendships (least(requester, addressee), greatest(requester, addressee));

alter table friendships enable row level security;

grant select, insert, delete on friendships to authenticated;
revoke update on friendships from authenticated;
grant update (status) on friendships to authenticated;

drop policy if exists friendships_select_own on friendships;
create policy friendships_select_own on friendships
  for select to authenticated
  using (
    requester in (select userdata_id from users where auth_user_id = auth.uid())
    or addressee in (select userdata_id from users where auth_user_id = auth.uid())
  );

drop policy if exists friendships_insert_own on friendships;
create policy friendships_insert_own on friendships
  for insert to authenticated
  with check (
    requester in (select userdata_id from users where auth_user_id = auth.uid())
    and status = 'pending'
  );

drop policy if exists friendships_update_addressee on friendships;
create policy friendships_update_addressee on friendships
  for update to authenticated
  using (
    addressee in (select userdata_id from users where auth_user_id = auth.uid())
  )
  with check (
    addressee in (select userdata_id from users where auth_user_id = auth.uid())
  );

drop policy if exists friendships_delete_own on friendships;
create policy friendships_delete_own on friendships
  for delete to authenticated
  using (
    requester in (select userdata_id from users where auth_user_id = auth.uid())
    or addressee in (select userdata_id from users where auth_user_id = auth.uid())
  );

create or replace function public.search_users(p_query text)
returns table (userdata_id integer, username text)
language sql
security definer
set search_path = ''
as $$
  select u.userdata_id, u.username::text
  from public.users as u
  where auth.uid() is not null
    and u.auth_user_id <> auth.uid()
    and length(trim(coalesce(p_query, ''))) >= 2
    and position(lower(trim(p_query)) in lower(u.username)) > 0
  order by u.username
  limit 20;
$$;

revoke all on function public.search_users(text) from public;
grant execute on function public.search_users(text) to authenticated;

create or replace function public.get_my_friendships()
returns table (
  friendship_id integer,
  other_userdata_id integer,
  username text,
  status text,
  direction text
)
language sql
security definer
set search_path = ''
as $$
  select
    f.friends_id,
    other_user.userdata_id,
    other_user.username::text,
    f.status,
    case
      when f.requester = me.userdata_id then 'sent'
      else 'received'
    end
  from public.friendships as f
  join public.users as me
    on me.auth_user_id = auth.uid()
  join public.users as other_user
    on other_user.userdata_id = case
      when f.requester = me.userdata_id then f.addressee
      else f.requester
    end
  where f.requester = me.userdata_id
     or f.addressee = me.userdata_id
  order by f.friends_id desc;
$$;

revoke all on function public.get_my_friendships() from public;
grant execute on function public.get_my_friendships() to authenticated;

create or replace function public.get_my_friends_activity()
returns table (
  other_userdata_id integer,
  username text,
  level integer,
  last_studied_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select
    other_user.userdata_id,
    other_user.username::text,
    coalesce(c.level, 1),
    greatest(game_activity.last_game_at, q.currdate)
  from public.friendships as f
  join public.users as me
    on me.auth_user_id = auth.uid()
  join public.users as other_user
    on other_user.userdata_id = case
      when f.requester = me.userdata_id then f.addressee
      else f.requester
    end
  left join public.currencycosmetics as c
    on c.currency_id = other_user.currency_id
  left join public.quiz_attempts as q
    on q.quiz_id = other_user.quiz_id
  left join lateral (
    select max(a.completed_at) as last_game_at
    from public.game_attempts as a
    where a.auth_user_id = other_user.auth_user_id
  ) as game_activity on true
  where f.status = 'accepted'
    and (
      f.requester = me.userdata_id
      or f.addressee = me.userdata_id
    )
  order by
    greatest(game_activity.last_game_at, q.currdate) desc nulls last,
    other_user.username
  limit 50;
$$;

revoke all on function public.get_my_friends_activity() from public;
grant execute on function public.get_my_friends_activity() to authenticated;

create or replace function public.get_friends_weekly_xp()
returns table (
  userdata_id integer,
  username text,
  level integer,
  weekly_xp bigint,
  is_self boolean
)
language sql
security definer
set search_path = ''
as $$
  with my_profile as (
    select u.userdata_id, u.auth_user_id
    from public.users as u
    where u.auth_user_id = auth.uid()
  ),
  eligible_profiles as (
    select
      u.userdata_id,
      u.auth_user_id,
      u.username,
      true as is_self
    from public.users as u
    join my_profile as me
      on me.userdata_id = u.userdata_id

    union all

    select
      friend.userdata_id,
      friend.auth_user_id,
      friend.username,
      false as is_self
    from public.friendships as f
    join my_profile as me
      on f.requester = me.userdata_id
      or f.addressee = me.userdata_id
    join public.users as friend
      on friend.userdata_id = case
        when f.requester = me.userdata_id then f.addressee
        else f.requester
      end
    where f.status = 'accepted'
  )
  select
    eligible.userdata_id,
    eligible.username::text,
    coalesce(c.level, 1),
    coalesce(sum(r.xp_awarded), 0)::bigint,
    eligible.is_self
  from eligible_profiles as eligible
  left join public.users as u
    on u.userdata_id = eligible.userdata_id
  left join public.currencycosmetics as c
    on c.currency_id = u.currency_id
  left join public.reward_completions as r
    on r.auth_user_id = eligible.auth_user_id
    and r.completed_at >= now() - interval '7 days'
  group by
    eligible.userdata_id,
    eligible.username,
    c.level,
    eligible.is_self
  order by
    coalesce(sum(r.xp_awarded), 0) desc,
    eligible.is_self desc,
    lower(eligible.username)
  limit 50;
$$;

revoke all on function public.get_friends_weekly_xp() from public;
grant execute on function public.get_friends_weekly_xp() to authenticated;