-- Player avatars (body, hairstyle and colours) chosen in the avatar editor.
-- Run after 20261208_remove_auth_users_from_public_profiles.sql and
-- 20261208_limit_users_update_columns.sql.

begin;

-- Option names, for example {"body": "male", "hair": "mohawk", "skin": "deep"}.
-- {} means the player hasn't made an avatar yet.
alter table public.users
    add column if not exists avatar jsonb not null default '{}'::jsonb;

alter table public.users
    drop constraint if exists users_avatar_shape;

alter table public.users
    add constraint users_avatar_shape check (
        jsonb_typeof(avatar) = 'object'
        and pg_column_size(avatar) <= 1024
    );

-- Players may edit their own avatar as well as username and bio.
-- users_update_own still limits them to their own row.
grant update (avatar) on public.users to authenticated;

-- Show the avatar on public profiles. New columns go at the end of the view.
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
    where eq.slot in ('hat', 'face', 'back')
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
