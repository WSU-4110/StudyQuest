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
