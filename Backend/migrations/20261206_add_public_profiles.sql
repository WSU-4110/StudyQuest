begin;

-- Add a short biography to each user's profile.
alter table public.users
  add column if not exists bio varchar(250) not null default '';

-- Expose only approved public profile information.
-- The view uses its owner's permissions intentionally,
-- allowing cross-user reads without opening private tables.
create or replace view public.public_profiles
with (security_invoker = false, security_barrier = true)
as
select
  u.user_id,
  u.userdata_id,
  u.username,
  u.bio,
  coalesce(c.xp, 0) as xp,
  coalesce(c.level, 1) as level,
  a.created_at as joined_at
from public.users as u
left join public.currencycosmetics as c
  on c.currency_id = u.currency_id
join auth.users as a
  on a.id = u.auth_user_id;

-- Remove default access permissions.
revoke all on public.public_profiles
  from public, anon, authenticated;

-- Allow signed-in users to read public profiles only.
grant select on public.public_profiles
  to authenticated;

commit;