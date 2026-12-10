<<<<<<< HEAD
﻿drop function if exists public.ensure_app_user(text);
=======

drop table if exists public.equipped, public.inventory, public.shop_items cascade;
drop function if exists public.ensure_app_user(text);
>>>>>>> 56af153745e881a9659977a677e1bf5a94b13b06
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

<<<<<<< HEAD
-- friendships AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
=======
-- Friendships
>>>>>>> 56af153745e881a9659977a677e1bf5a94b13b06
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
<<<<<<< HEAD
grant execute on function public.get_friends_weekly_xp() to authenticated;
=======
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
  asset          text,                      -- art path under assets/avatar/cosmetics, null for titles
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
  for select to authenticated using (active);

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
  ('hat_headphones',     'Headphones',       'hat',   80, 1, 'uncommon',  'head/headphones'),
  ('hat_graduation_cap', 'Graduation Cap',   'hat',  150, 2, 'uncommon',  'head/graduation-cap'),
  ('hat_helicopter_hat', 'Helicopter Hat',   'hat',  250, 3, 'rare',      'head/helicopter-hat'),
  ('hat_crown',          'Crown',            'hat',  500, 5, 'legendary', 'head/crown'),
  ('back_cape',          'Hero Cape',        'back', 300, 4, 'epic',      'back/cape')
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
>>>>>>> 56af153745e881a9659977a677e1bf5a94b13b06
