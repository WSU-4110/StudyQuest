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
