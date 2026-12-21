
drop view if exists public.public_profiles;
drop table if exists public.profile_titles, public.user_achievements, public.achievements cascade;
drop table if exists public.equipped, public.inventory, public.shop_items cascade;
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
  quiz_id integer not null unique references quiz_attempts(quiz_id),
  -- Avatar option names from the avatar editor; {} until the player makes one.
  avatar jsonb not null default '{}'::jsonb
    constraint users_avatar_shape check (
      jsonb_typeof(avatar) = 'object' and pg_column_size(avatar) <= 1024
    ),
  bio varchar(250) not null default '',
  -- Join date shown on profiles, kept here so public_profiles doesn't need auth.users.
  created_at timestamptz not null default now()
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
  -- Longest run of correct answers in a game; null when it wasn't recorded.
  best_streak integer check (best_streak >= 0),
  constraint game_attempts_counts_valid
    check (correct >= 0 and total >= 0)
);

alter table public.game_attempts
  add column if not exists missed_questions jsonb not null default '[]'::jsonb;

alter table public.game_attempts
  add column if not exists best_streak integer check (best_streak >= 0);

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

-- Players may only edit their username, bio and avatar, not IDs or join date.
-- users_update_own still limits them to their own row.
revoke update on users from anon, authenticated;
grant update (username, bio, avatar) on users to authenticated;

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
-- Coins get a level bonus and XP a day-streak bonus; currency_earned and
-- xp_earned are what was actually awarded.
-- The frontend must provide a completion ID for each activity.
drop function if exists public.award_activity_rewards(
  uuid, text, integer, integer
);

create function public.award_activity_rewards(
  p_completion_id uuid,
  p_activity_type text,
  p_xp integer,
  p_currency integer
)
returns table (
  xp integer,
  level integer,
  currency integer,
  currency_earned integer,
  xp_earned integer,
  streak_days integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_currency_id integer;
  v_level integer;
  v_earned integer;
  v_today date := (now() at time zone 'UTC')::date;
  v_streak integer;
  v_xp_earned integer;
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

  select c.currency_id, c.level
    into v_currency_id, v_level
  from public.users as u
  join public.currencycosmetics as c
    on c.currency_id = u.currency_id
  where u.auth_user_id = v_uid
  for update of c;

  if not found then
    raise exception 'No profile found for this user';
  end if;

  -- Coin bonus: 0.4% for each level above 1, up to +20% at level 51.
  -- Must match coinBonusPercent in Frontend/src/lib/playerStats.js.
  v_earned := p_currency
    + p_currency * least(greatest(v_level - 1, 0), 50) * 4 / 1000;

  -- Day streak: today plus the days in a row before it (UTC) that have a
  -- rewarded quiz or game.
  select 1 + count(*)
    into v_streak
  from (
    select days.d, row_number() over (order by days.d desc) as rn
    from (
      select distinct (rc.completed_at at time zone 'UTC')::date as d
      from public.reward_completions as rc
      where rc.auth_user_id = v_uid
        and rc.completed_at >= now() - interval '366 days'
    ) as days
    where days.d < v_today
  ) as ranked
  where ranked.d = v_today - ranked.rn::integer;

  -- XP bonus: 2% for each streak day after the first, up to +20% at 11 days.
  -- Must match xpBonusPercent in Frontend/src/lib/playerStats.js.
  v_xp_earned := p_xp
    + p_xp * least(greatest(v_streak - 1, 0), 10) * 2 / 100;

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
    v_xp_earned,
    v_earned
  )
  on conflict (completion_id) do nothing;

  if not found then
    raise exception 'Rewards already claimed for this completion';
  end if;

  return query
  update public.currencycosmetics as c
  set xp = c.xp + v_xp_earned,
      currency = c.currency + v_earned,
      level = 1 + (c.xp + v_xp_earned) / 500
  where c.currency_id = v_currency_id
  returning c.xp, c.level, c.currency, v_earned, v_xp_earned, v_streak;
end;
$$;

revoke all on function public.award_activity_rewards(
  uuid, text, integer, integer
) from public, anon;

grant execute on function public.award_activity_rewards(
  uuid, text, integer, integer
) to authenticated;

-- Friendships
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

--Shop and inventory (Sprint 3, FR-8)

create table public.shop_items (
  id             text primary key,
  name           text not null,
  slot           text not null check (slot in
                   ('hat','face','back','armor','weapon','background','frame','title')),
  price          integer not null check (price >= 0),
  required_level integer not null default 1 check (required_level >= 1),
  rarity         text not null default 'common'
                 check (rarity in ('common','uncommon','rare','epic','legendary')),
  asset          text,                      -- art path under assets/avatar/cosmetics, or title/<style> for titles
  active         boolean not null default true
);

create table public.inventory (
  user_id     integer not null references public.users(user_id) on delete cascade,
  item_id     text    not null references public.shop_items(id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.equipped (
  user_id integer not null references public.users(user_id) on delete cascade,
  slot    text    not null,
  item_id text    not null references public.shop_items(id),
  primary key (user_id, slot),
  foreign key (user_id, item_id) references public.inventory(user_id, item_id) on delete cascade
);

alter table public.shop_items enable row level security;
alter table public.inventory  enable row level security;
alter table public.equipped   enable row level security;

create policy shop_items_read on public.shop_items
  for select to authenticated
  using (
    active
    or id in (
      select i.item_id
      from public.inventory i
      join public.users u on u.user_id = i.user_id
      where u.auth_user_id = auth.uid()
    )
  );

create policy inventory_select_own on public.inventory
  for select to authenticated
  using (user_id in (select u.user_id from public.users u where u.auth_user_id = auth.uid()));

create policy equipped_select_all on public.equipped
  for select to authenticated using (true);

create or replace function public.purchase_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid         integer;
  v_currency_id integer;
  v_item        public.shop_items%rowtype;
  v_level       integer;
  v_coins       integer;
begin
  select u.user_id, u.currency_id into v_uid, v_currency_id
  from public.users u where u.auth_user_id = auth.uid();
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select * into v_item from public.shop_items where id = p_item_id and active;
  if not found then raise exception 'Item not found'; end if;

  -- lock the wallet row so two purchases can't race
  select c.level, c.currency into v_level, v_coins
  from public.currencycosmetics c where c.currency_id = v_currency_id for update;

  if exists (select 1 from public.inventory where user_id = v_uid and item_id = p_item_id) then
    raise exception 'You already own this item';
  end if;
  if v_level < v_item.required_level then
    raise exception 'Requires level %', v_item.required_level;
  end if;
  if v_coins < v_item.price then
    raise exception 'Not enough coins';
  end if;

  update public.currencycosmetics set currency = currency - v_item.price
  where currency_id = v_currency_id;
  insert into public.inventory (user_id, item_id) values (v_uid, p_item_id);

  return jsonb_build_object('item_id', p_item_id, 'coins_left', v_coins - v_item.price);
end $$;

create or replace function public.equip_item(p_item_id text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid  integer;
  v_slot text;
begin
  select u.user_id into v_uid from public.users u where u.auth_user_id = auth.uid();
  if v_uid is null then raise exception 'Not authenticated'; end if;

  insert into public.inventory (user_id, item_id)
  select v_uid, s.id from public.shop_items s
  where s.id = p_item_id and s.active and s.price = 0
  on conflict (user_id, item_id) do nothing;

  select s.slot into v_slot
  from public.inventory i join public.shop_items s on s.id = i.item_id
  where i.user_id = v_uid and i.item_id = p_item_id;
  if v_slot is null then raise exception 'You do not own this item'; end if;

  insert into public.equipped (user_id, slot, item_id) values (v_uid, v_slot, p_item_id)
  on conflict (user_id, slot) do update set item_id = excluded.item_id;
end $$;

create or replace function public.unequip_slot(p_slot text)
returns void
language sql
security definer
set search_path to ''
as $$
  delete from public.equipped
  where slot = p_slot
    and user_id = (select u.user_id from public.users u where u.auth_user_id = auth.uid());
$$;

grant execute on function public.purchase_item(text), public.equip_item(text),
                          public.unequip_slot(text) to authenticated;

-- Starter catalog (prices and levels are placeholders to tune with the group)
insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('face_round_glasses', 'Round Glasses',    'face',  40, 1, 'common',    'face/round-glasses'),
  ('face_sunglasses',    'Sunglasses',       'face',  60, 1, 'common',    'face/sunglasses'),
  ('face_pixel_shades',  'Pixel Shades',     'face', 120, 2, 'uncommon',  'face/pixel-shades'),
  ('face_hockey_mask',   'Hockey Mask',      'face', 200, 3, 'rare',      'face/hockey-mask'),
  ('face_blush_stickers', 'Blush Stickers',  'face',  50, 1, 'common',    'face/blush-stickers'),
  ('face_eye_patch',     'Eye Patch',        'face', 100, 2, 'uncommon',  'face/eye-patch'),
  ('face_heart_glasses', 'Heart Glasses',    'face', 120, 2, 'uncommon',  'face/heart-glasses'),
  ('face_flash_mask',    'Crimson Quick',    'face', 800, 7, 'legendary', 'face/flash-mask'),
  ('face_dark_vigilante', 'Dark Vigilante',  'face', 800, 7, 'legendary', 'face/dark-vigilante'),
  ('hat_headphones',     'Headphones',       'hat',   80, 1, 'uncommon',  'head/headphones'),
  ('hat_graduation_cap', 'Graduation Cap',   'hat',  150, 2, 'uncommon',  'head/graduation-cap'),
  ('hat_helicopter_hat', 'Helicopter Hat',   'hat',  250, 3, 'rare',      'head/helicopter-hat'),
  ('hat_crown',          'Crown',            'hat',  500, 5, 'legendary', 'head/crown'),
  ('hat_angel_halo',     'Angel Halo',       'hat',  450, 5, 'epic',      'head/angel-halo'),
  ('hat_demon_horns',    'Demon Horns',      'hat',  450, 5, 'epic',      'head/demon-horns'),
  ('hat_cat_ears',       'Cat Ears',         'hat',  150, 2, 'uncommon',  'head/cat-ears'),
  ('hat_frog',           'Frog Head',        'hat',  300, 3, 'rare',      'head/frog'),
  ('hat_emerald_shard',  'Emerald Shard',    'hat',  900, 8, 'legendary', 'head/emerald-shard'),
  ('back_cape',          'Hero Cape',        'back', 300, 4, 'epic',      'back/cape'),
  ('back_dark_cape',     'Dark Cape',        'back', 400, 5, 'epic',      'back/dark-cape'),
  ('back_jetpack',       'Jetpack',          'back', 500, 5, 'epic',      'back/jetpack'),
  ('back_angel_wings',   'Angel Wings',      'back', 750, 6, 'legendary', 'back/angel-wings'),
  ('back_demon_wings',   'Demon Wings',      'back', 750, 6, 'legendary', 'back/demon-wings'),
  ('aura_stink',         'Stinky Aura',      'background', 350, 4, 'rare', 'aura/stink'),
  ('aura_shadow',        'Shadow Aura',      'background', 500, 5, 'epic', 'aura/shadow'),
  ('aura_flame',         'Flame Aura',       'background', 750, 6, 'legendary', 'aura/flame'),
  ('aura_holy',          'Holy Aura',        'background', 500, 5, 'epic', 'aura/holy'),
  ('aura_lovestruck',    'Lovestruck Aura',  'background', 150, 2, 'uncommon', 'aura/lovestruck'),
  ('aura_lightning',     'Lightning Aura',   'background', 500, 5, 'epic', 'aura/lightning'),
  ('aura_frost',         'Frost Aura',       'background', 300, 3, 'rare', 'aura/frost'),
  ('aura_scholar',       'Scholar Aura',     'background', 300, 3, 'rare', 'aura/scholar'),
  ('aura_bat',           'Bat Aura',         'background', 800, 7, 'legendary', 'aura/bat'),
  ('title_lightning',    'Crimson Quick',    'title', 500, 5, 'epic',      'title/lightning'),
  ('title_shadow',       'Shadow',           'title', 500, 5, 'epic',      'title/shadow'),
  ('title_bat',          'Dark Vigilante',   'title', 800, 7, 'legendary', 'title/bat'),
  ('title_wood',         'Timberheart',      'title', 150, 2, 'uncommon',  'title/wood'),
  ('title_gothic',       'Gravekeeper',      'title', 500, 5, 'epic',      'title/gothic'),
  ('title_royal',        'Monarch',          'title', 800, 8, 'legendary', 'title/royal'),
  ('title_noob',         'Certified Noob',   'title', 800, 6, 'legendary', 'title/noob'),
  ('title_celestial',    'Stargazer',        'title', 800, 7, 'legendary', 'title/celestial'),
  ('title_sakura',       'Petal Dancer',     'title', 500, 5, 'epic',      'title/sakura'),
  ('title_sea',          'Tidecaller',       'title', 500, 5, 'epic',      'title/sea'),
  ('title_forest',       'Grovekeeper',      'title', 500, 5, 'epic',      'title/forest'),
  ('title_frozen',       'Frostbound',       'title', 500, 5, 'epic',      'title/frozen'),
  ('title_apocalyptic',  'Wastelander',      'title', 800, 7, 'legendary', 'title/apocalyptic'),
  ('title_omori',        'Daydreamer',       'title', 300, 3, 'rare',      'title/omori'),
  ('frame_plain',        'Purple Frame (Legacy)', 'frame', 0, 1, 'common',    'frame/plain'),
  ('frame_wood',         'Wooden Frame',     'frame', 150, 2, 'uncommon', 'frame/wood'),
  ('frame_gothic',       'Gothic Frame',     'frame', 500, 5, 'epic',     'frame/gothic'),
  ('frame_royal',        'Royal Frame',      'frame', 1000, 8, 'legendary', 'frame/royal'),
  ('frame_noob',         'Noob Frame',       'frame', 750, 6, 'legendary', 'frame/noob'),
  ('frame_celestial', 'Celestial Frame', 'frame', 850, 7, 'legendary', 'frame/celestial'),
  ('frame_sakura', 'Sakura Frame', 'frame', 600, 5, 'epic', 'frame/sakura'),
  ('frame_sea', 'Deep Sea Frame', 'frame', 600, 5, 'epic', 'frame/sea'),
  ('frame_forest', 'Enchanted Forest Frame', 'frame', 550, 5, 'epic', 'frame/forest'),
  ('frame_frozen', 'Frozen Frame', 'frame', 600, 5, 'epic', 'frame/frozen'),
  ('frame_apocalyptic',  'Apocalyptic Frame', 'frame', 900, 7, 'legendary', 'frame/apocalyptic'),
  ('frame_omori',        'Daydream Frame',   'frame', 300, 3, 'rare',      'frame/omori')
on conflict (id) do nothing;

insert into public.shop_items (id, name, slot, price, required_level, rarity, asset, active) values
  ('title_founder', 'Founder', 'title', 0, 1, 'legendary', 'title/founder', false)
on conflict (id) do nothing;




-- Study set discovery (extends FR-19). Same as
-- migrations/20261207_study_sets_tables.sql, so a fresh database gets it too.
-- Existing sets are copied out of studysets.sets by
-- migrations/20261207_migrate_study_set_blobs.sql.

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
  -- Path of the question's picture in the question-images Storage bucket.
  -- With several pictures, the first one's path.
  image_path text
    check (image_path is null or length(image_path) between 1 and 300),
  -- Every picture: [{ path, kind?, text?, source?: { path, box, page? } }].
  -- Null when the card has none.
  images jsonb
    constraint study_questions_images_shape check (
      images is null
      or (
        jsonb_typeof(images) = 'array'
        and jsonb_array_length(images) between 1 and 4
        and length(images::text) <= 40000
      )
    ),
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


-- Player profiles: profile editing, achievements and titles, and the
-- public_profiles view. Same end result as running the profile migrations
-- (20261206_add_public_profiles.sql to 20261208_user_avatars.sql), so a fresh
-- database gets them too. Their columns are in the users and game_attempts
-- tables above.

-- ---------------------------------------------------------------------------
-- Editing your profile
-- ---------------------------------------------------------------------------

-- Changes the signed-in player's username and bio.
create or replace function public.update_profile(
  p_username text,
  p_bio text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_username text := trim(coalesce(p_username, ''));
  v_bio text := trim(coalesce(p_bio, ''));
begin
  -- Require an authenticated user.
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  -- Validate username.
  if v_username !~ '^[A-Za-z0-9_]{1,18}$' then
    raise exception
      'Username must contain 1-18 letters, numbers, or underscores.';
  end if;

  -- Validate bio length.
  if char_length(v_bio) > 250 then
    raise exception 'Bio cannot exceed 250 characters.';
  end if;

  -- Update only the authenticated user's profile.
  update public.users
  set
    username = v_username,
    bio = v_bio
  where auth_user_id = auth.uid();

  if not found then
    raise exception 'Your profile could not be found.';
  end if;

exception
  when unique_violation then
    raise exception
      'That username is already taken. Please choose another one.';
end;
$$;

revoke all on function public.update_profile(text, text)
from public, anon, authenticated;

grant execute on function public.update_profile(text, text)
to authenticated;

-- ---------------------------------------------------------------------------
-- Achievements and titles
-- ---------------------------------------------------------------------------

-- Every achievement and the title it unlocks. metric names the statistic
-- that's compared with threshold.
create table public.achievements (
  achievement_id text primary key,
  name text not null,
  description text not null,
  title text not null unique,
  metric text not null,
  threshold integer not null check (threshold > 0),
  display_order integer not null unique,

  constraint achievements_valid_metric check (
    metric in (
      'quizzes_taken',
      'games_played',
      'best_streak',
      'level',
      'study_sets_created'
    )
  )
);

-- Achievements each player has earned.
create table public.user_achievements (
  user_id integer not null
    references public.users(user_id)
    on delete cascade,

  achievement_id text not null
    references public.achievements(achievement_id)
    on delete restrict,

  unlocked_at timestamptz not null default now(),

  primary key (user_id, achievement_id)
);

-- The earned title each player shows. No row means the default, Novice.
create table public.profile_titles (
  user_id integer primary key
    references public.users(user_id)
    on delete cascade,

  achievement_id text not null,

  selected_at timestamptz not null default now(),

  constraint profile_titles_earned_achievement_fkey
    foreign key (user_id, achievement_id)
    references public.user_achievements(
      user_id,
      achievement_id
    )
    on delete cascade
);

-- No direct table access; the functions below read and write these tables.
alter table public.achievements
  enable row level security;

alter table public.user_achievements
  enable row level security;

alter table public.profile_titles
  enable row level security;

revoke all on table
  public.achievements,
  public.user_achievements,
  public.profile_titles
from public, anon, authenticated;

insert into public.achievements (
  achievement_id, name, description, title, metric, threshold, display_order
) values
  ('first_steps',     'First Steps',     'Complete your first quiz.', 'Apprentice',    'quizzes_taken',       1,  1),
  ('quiz_enthusiast', 'Quiz Enthusiast', 'Complete 10 quizzes.',      'Scholar',       'quizzes_taken',      10,  2),
  ('quiz_master',     'Quiz Master',     'Complete 50 quizzes.',      'Quiz Master',   'quizzes_taken',      50,  3),
  ('game_beginner',   'Game Beginner',   'Complete your first game.', 'Adventurer',    'games_played',        1,  4),
  ('game_veteran',    'Game Veteran',    'Complete 25 games.',        'Veteran',       'games_played',       25,  5),
  ('on_a_roll',       'On a Roll',       'Achieve a streak of 5.',    'Streak Seeker', 'best_streak',         5,  6),
  ('unstoppable',     'Unstoppable',     'Achieve a streak of 10.',   'Unstoppable',   'best_streak',        10,  7),
  ('rising_star',     'Rising Star',     'Reach level 5.',            'Rising Star',   'level',               5,  8),
  ('study_legend',    'Study Legend',    'Reach level 10.',           'Study Legend',  'level',              10,  9),
  ('study_creator',   'Study Creator',   'Own 5 study sets.',         'Creator',       'study_sets_created',  5, 10);

-- Unlocks every achievement the signed-in player now qualifies for and
-- returns how many were new.
create or replace function public.refresh_my_achievements()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid := auth.uid();
  v_user_id integer;
  v_level integer;
  v_quizzes_taken bigint;
  v_games_played bigint;
  v_best_streak integer;
  v_study_sets_created bigint;
  v_unlocked_count integer;
begin
  -- Require an authenticated player.
  if v_auth_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Retrieve the player's ID and current level.
  select
    u.user_id,
    coalesce(c.level, 1)
  into
    v_user_id,
    v_level
  from public.users as u
  left join public.currencycosmetics as c
    on c.currency_id = u.currency_id
  where u.auth_user_id = v_auth_user_id;

  if v_user_id is null then
    raise exception 'Player profile not found';
  end if;

  -- Calculate quiz, game, and streak statistics.
  select
    count(*) filter (
      where g.mode_id = 'practice-quiz'
    ),
    count(*) filter (
      where g.mode_id <> 'practice-quiz'
    ),
    coalesce(
      max(g.best_streak) filter (
        where g.mode_id <> 'practice-quiz'
      ),
      0
    )
  into
    v_quizzes_taken,
    v_games_played,
    v_best_streak
  from public.game_attempts as g
  where g.auth_user_id = v_auth_user_id;

  -- Count study sets owned by the player.
  select count(*)
  into v_study_sets_created
  from public.study_sets as s
  where s.owner_id = v_auth_user_id;

  -- Unlock every achievement whose requirement is met.
  insert into public.user_achievements (
    user_id,
    achievement_id
  )
  select
    v_user_id,
    a.achievement_id
  from public.achievements as a
  where
    case a.metric
      when 'quizzes_taken'
        then v_quizzes_taken
      when 'games_played'
        then v_games_played
      when 'best_streak'
        then v_best_streak
      when 'level'
        then v_level
      when 'study_sets_created'
        then v_study_sets_created
      else 0
    end >= a.threshold
  on conflict (user_id, achievement_id)
  do nothing;

  -- Return the number of newly unlocked achievements.
  get diagnostics v_unlocked_count = row_count;

  return v_unlocked_count;
end;
$function$;

revoke all on function public.refresh_my_achievements()
from public, anon, authenticated;

grant execute on function public.refresh_my_achievements()
to authenticated;

-- The signed-in player's earned titles, marking the one they've selected.
create or replace function public.get_my_earned_titles()
returns table (
  achievement_id text,
  title text,
  unlocked_at timestamptz,
  is_selected boolean
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    a.achievement_id,
    a.title,
    ua.unlocked_at,
    coalesce(
      pt.achievement_id = a.achievement_id,
      false
    ) as is_selected
  from public.users as u
  join public.user_achievements as ua
    on ua.user_id = u.user_id
  join public.achievements as a
    on a.achievement_id = ua.achievement_id
  left join public.profile_titles as pt
    on pt.user_id = u.user_id
  where u.auth_user_id = auth.uid()
  order by a.display_order;
$function$;

revoke all on function public.get_my_earned_titles()
from public, anon, authenticated;

grant execute on function public.get_my_earned_titles()
to authenticated;

-- Selects one of your earned titles to show on your profile. Null goes back
-- to the default title.
create or replace function public.set_profile_title(
  p_achievement_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid := auth.uid();
  v_user_id integer;
begin
  -- Require an authenticated player.
  if v_auth_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Retrieve the player's ID.
  select u.user_id
  into v_user_id
  from public.users as u
  where u.auth_user_id = v_auth_user_id;

  if v_user_id is null then
    raise exception 'Player profile not found';
  end if;

  -- A null achievement ID restores the default title.
  if p_achievement_id is null then
    delete from public.profile_titles
    where user_id = v_user_id;

    return;
  end if;

  -- Verify that the player has earned the achievement.
  if not exists (
    select 1
    from public.user_achievements as ua
    where ua.user_id = v_user_id
      and ua.achievement_id = p_achievement_id
  ) then
    raise exception 'You have not earned this title';
  end if;

  -- Select the earned title.
  insert into public.profile_titles (
    user_id,
    achievement_id,
    selected_at
  )
  values (
    v_user_id,
    p_achievement_id,
    now()
  )
  on conflict (user_id)
  do update set
    achievement_id = excluded.achievement_id,
    selected_at = excluded.selected_at;
end;
$function$;

revoke all on function public.set_profile_title(text)
from public, anon, authenticated;

grant execute on function public.set_profile_title(text)
to authenticated;

-- A player's unlocked achievements, for their profile page.
create or replace function public.get_profile_achievements(
  p_user_id integer
)
returns table (
  achievement_id text,
  name text,
  description text,
  title text,
  unlocked_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    a.achievement_id,
    a.name,
    a.description,
    a.title,
    ua.unlocked_at
  from public.user_achievements as ua
  join public.achievements as a
    on a.achievement_id = ua.achievement_id
  where auth.uid() is not null
    and ua.user_id = p_user_id
  order by a.display_order;
$function$;

revoke all on function public.get_profile_achievements(integer)
from public, anon, authenticated;

grant execute on function public.get_profile_achievements(integer)
to authenticated;

-- ---------------------------------------------------------------------------
-- Public study sets on a profile
-- ---------------------------------------------------------------------------

-- A player's public study sets. Private and friends-only sets are left out.
create or replace function public.get_profile_public_study_sets(
  p_user_id integer
)
returns table (
  id uuid,
  title text,
  subject text,
  tags text[],
  creator text,
  question_count integer,
  play_count integer,
  created_at timestamp with time zone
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
    u.username::text,
    (
      select count(*)::integer
      from public.study_questions as q
      where q.study_set_id = s.id
    ) as question_count,
    s.play_count,
    s.created_at
  from public.study_sets as s
  join public.users as u
    on u.auth_user_id = s.owner_id
  where auth.uid() is not null
    and u.user_id = p_user_id
    and s.visibility = 'public'
  order by s.created_at desc, s.id;
$$;

-- Only authenticated users may execute this function.

revoke all on function
  public.get_profile_public_study_sets(integer)
from public, anon, authenticated;

grant execute on function
  public.get_profile_public_study_sets(integer)
to authenticated;

-- ---------------------------------------------------------------------------
-- Public profiles
-- ---------------------------------------------------------------------------

-- What players can see about each other. The view runs with its owner's
-- rights, so it can read across players without opening the private tables.
-- create or replace view can only add columns at the end, so add new ones last.
create or replace view public.public_profiles
with (
  security_invoker = false,
  security_barrier = true
)
as
select
  u.user_id,
  u.userdata_id,
  u.username,
  u.bio,
  coalesce(c.xp, 0) as xp,
  coalesce(c.level, 1) as level,
  u.created_at as joined_at,
  coalesce(s.quizzes_taken, 0) as quizzes_taken,
  coalesce(s.games_played, 0) as games_played,
  s.average_score,
  s.best_streak,
  coalesce(e.equipped, '{}'::jsonb) as equipped,
  coalesce(at.title, 'Novice') as title,
  u.avatar
from public.users as u
left join public.currencycosmetics as c
  on c.currency_id = u.currency_id
left join (
  select
    auth_user_id,
    count(*) filter (
      where mode_id = 'practice-quiz'
    ) as quizzes_taken,
    count(*) filter (
      where mode_id <> 'practice-quiz'
    ) as games_played,
    round(
      avg(correct::numeric / nullif(total, 0))
      filter (where total > 0) * 100
    ) as average_score,
    max(best_streak) filter (
      where mode_id <> 'practice-quiz'
    ) as best_streak
  from public.game_attempts
  group by auth_user_id
) as s
  on s.auth_user_id = u.auth_user_id
left join (
  select
    eq.user_id,
    jsonb_object_agg(eq.slot, si.asset) as equipped
  from public.equipped as eq
  join public.shop_items as si
    on si.id = eq.item_id
    and si.slot = eq.slot
  where eq.slot in ('hat', 'face', 'back', 'frame', 'background', 'title')
    and si.asset is not null
  group by eq.user_id
) as e
  on e.user_id = u.user_id
left join public.profile_titles as pt
  on pt.user_id = u.user_id
left join public.achievements as at
  on at.achievement_id = pt.achievement_id;

revoke all on public.public_profiles
from public, anon, authenticated;

grant select on public.public_profiles
to authenticated;

-- ---------------------------------------------------------------------------
-- Question pictures
-- ---------------------------------------------------------------------------

-- Pictures live under a folder named after the uploader's auth user id.
-- File names are random UUIDs, so a picture can only be found through a set
-- that shows it.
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
