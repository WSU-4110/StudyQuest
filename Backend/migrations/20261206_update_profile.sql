begin;

create or replace function public.update_profile(
    p_username text,
    p_bio text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_username text := trim(coalesce(p_username, ''));
    v_bio text := trim(coalesce(p_bio, ''));
begin
    -- Require an authenticated user.
    if auth.uid() is null then
        raise exception 'You must be signed in.';
    end if;

    -- Validate username.
    if v_username !~ '^[A-Za-z0-9_]{1,18}$' then
        raise exception
            'Username must contain 1-18 letters, numbers, or underscores.';
    end if;

    -- Validate bio length.
    if char_length(v_bio) > 250 then
        raise exception 'Bio cannot exceed 250 characters.';
    end if;

    -- Update only the authenticated user's profile.
    update public.users
    set
        username = v_username,
        bio = v_bio
    where auth_user_id = auth.uid();

    if not found then
        raise exception 'Your profile could not be found.';
    end if;

exception
    when unique_violation then
        raise exception
            'That username is already taken. Please choose another one.';
end;
$$;

revoke all on function public.update_profile(text, text)
from public, anon, authenticated;

grant execute on function public.update_profile(text, text)
to authenticated;

commit;