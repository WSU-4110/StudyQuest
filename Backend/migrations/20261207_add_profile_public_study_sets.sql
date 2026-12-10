-- Retrieve public study sets belonging to a player profile.
-- Private and friends-only study sets are excluded.

begin;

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

commit;