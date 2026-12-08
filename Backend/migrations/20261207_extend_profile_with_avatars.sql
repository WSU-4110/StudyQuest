-- Expose equipped cosmetic assets on public player profiles.
-- Preserve existing profile information and player statistics.

begin;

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
    a.created_at as joined_at,
    coalesce(s.quizzes_taken, 0) as quizzes_taken,
    coalesce(s.games_played, 0) as games_played,
    s.average_score,
    s.best_streak,
    coalesce(e.equipped, '{}'::jsonb) as equipped
from public.users as u
left join public.currencycosmetics as c
    on c.currency_id = u.currency_id
join auth.users as a
    on a.id = u.auth_user_id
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
        jsonb_object_agg(
            eq.slot,
            si.asset
        ) as equipped
    from public.equipped as eq
    join public.shop_items as si
        on si.id = eq.item_id
        and si.slot = eq.slot
    where eq.slot in ('hat', 'face', 'back')
        and si.asset is not null
        and si.active = true
    group by eq.user_id
) as e
    on e.user_id = u.user_id;

-- Restrict public profile access to authenticated users.
revoke all on public.public_profiles
from public, anon, authenticated;

grant select on public.public_profiles
to authenticated;

commit;