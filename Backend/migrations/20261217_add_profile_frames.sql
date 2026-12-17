begin;

insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_plain',  'Purple Frame (Legacy)', 'frame',   0, 1, 'common', 'frame/plain'),
  ('frame_gothic', 'Gothic Frame',       'frame', 500, 5, 'epic',   'frame/gothic')
on conflict (id) do nothing;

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
  where eq.slot in ('hat', 'face', 'back', 'frame')
    and si.asset is not null
    and si.active = true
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

commit;
