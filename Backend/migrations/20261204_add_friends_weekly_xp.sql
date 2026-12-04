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
