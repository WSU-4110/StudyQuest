begin;

-- =====================================================
-- 1. Achievement definitions
-- =====================================================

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

-- =====================================================
-- 2. Earned achievements
-- =====================================================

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

-- =====================================================
-- 3. Selected player titles
-- =====================================================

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

-- =====================================================
-- 4. Enable row-level security
-- =====================================================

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

-- =====================================================
-- 5. Achievement catalog
-- =====================================================

insert into public.achievements (
    achievement_id,
    name,
    description,
    title,
    metric,
    threshold,
    display_order
)
values
    (
        'first_steps',
        'First Steps',
        'Complete your first quiz.',
        'Apprentice',
        'quizzes_taken',
        1,
        1
    ),
    (
        'quiz_enthusiast',
        'Quiz Enthusiast',
        'Complete 10 quizzes.',
        'Scholar',
        'quizzes_taken',
        10,
        2
    ),
    (
        'quiz_master',
        'Quiz Master',
        'Complete 50 quizzes.',
        'Quiz Master',
        'quizzes_taken',
        50,
        3
    ),
    (
        'game_beginner',
        'Game Beginner',
        'Complete your first game.',
        'Adventurer',
        'games_played',
        1,
        4
    ),
    (
        'game_veteran',
        'Game Veteran',
        'Complete 25 games.',
        'Veteran',
        'games_played',
        25,
        5
    ),
    (
        'on_a_roll',
        'On a Roll',
        'Achieve a streak of 5.',
        'Streak Seeker',
        'best_streak',
        5,
        6
    ),
    (
        'unstoppable',
        'Unstoppable',
        'Achieve a streak of 10.',
        'Unstoppable',
        'best_streak',
        10,
        7
    ),
    (
        'rising_star',
        'Rising Star',
        'Reach level 5.',
        'Rising Star',
        'level',
        5,
        8
    ),
    (
        'study_legend',
        'Study Legend',
        'Reach level 10.',
        'Study Legend',
        'level',
        10,
        9
    ),
    (
        'study_creator',
        'Study Creator',
        'Own 5 study sets.',
        'Creator',
        'study_sets_created',
        5,
        10
    );

-- =====================================================
-- 6. Automatically unlock eligible achievements
-- =====================================================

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

-- =====================================================
-- 7. Retrieve the player's earned titles
-- =====================================================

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

-- =====================================================
-- 8. Select or clear an earned player title
-- =====================================================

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

-- =====================================================
-- 9. Retrieve a player's public achievement showcase
-- =====================================================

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

-- =====================================================
-- 10. Extend public profiles with selected player titles
-- =====================================================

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
    a.created_at as joined_at,
    coalesce(s.quizzes_taken, 0) as quizzes_taken,
    coalesce(s.games_played, 0) as games_played,
    s.average_score,
    s.best_streak,
    coalesce(e.equipped, '{}'::jsonb) as equipped,

    -- Display the selected earned title or the default.
    coalesce(at.title, 'Novice') as title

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
    on e.user_id = u.user_id

-- Retrieve the player's selected achievement.
left join public.profile_titles as pt
    on pt.user_id = u.user_id

-- Retrieve the title associated with that achievement.
left join public.achievements as at
    on at.achievement_id = pt.achievement_id;

-- Preserve existing public profile access controls.
revoke all on public.public_profiles
from public, anon, authenticated;

grant select on public.public_profiles
to authenticated;

-- =====================================================
-- 11. Complete migration
-- =====================================================

commit;