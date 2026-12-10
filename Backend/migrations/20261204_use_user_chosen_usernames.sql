create unique index if not exists users_username_ci_uniq
  on public.users (lower(username));

create or replace function public.ensure_app_user(p_username text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_username text;
  v_userdata_id integer;
  v_studysets_id integer;
  v_currency_id integer;
  v_quiz_id integer;
  v_existing_studysets_id integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select studysets_id
  into v_existing_studysets_id
  from public.users
  where auth_user_id = v_uid;

  if found then
    return v_existing_studysets_id;
  end if;

  select email into v_email from auth.users where id = v_uid;
  v_email := left(coalesce(nullif(v_email, ''), v_uid::text || '@users.local'), 50);

  v_username := regexp_replace(
    coalesce(nullif(trim(p_username), ''), split_part(v_email, '@', 1), 'user'),
    '[^a-zA-Z0-9_]',
    '',
    'g'
  );
  if v_username = '' then
    v_username := 'user';
  end if;
  v_username := left(v_username, 18);

  if exists (
    select 1
    from public.users as u
    where lower(u.username) = lower(v_username)
      and u.auth_user_id <> v_uid
  ) then
    raise exception 'That username is already taken. Please choose another one.';
  end if;

  select userdata_id into v_userdata_id from public.userdata where email = v_email;
  if not found then
    insert into public.userdata (email, password)
    values (v_email, 'auth')
    returning userdata_id into v_userdata_id;
  end if;

  insert into public.studysets default values
  returning studysets_id into v_studysets_id;

  insert into public.currencycosmetics default values
  returning currency_id into v_currency_id;

  insert into public.quiz_attempts default values
  returning quiz_id into v_quiz_id;

  insert into public.users (
    username, userdata_id, studysets_id, currency_id, quiz_id, auth_user_id
  )
  values (
    v_username, v_userdata_id, v_studysets_id, v_currency_id, v_quiz_id, v_uid
  );

  return v_studysets_id;
end;
$$;

grant execute on function public.ensure_app_user(text) to authenticated;

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select trim(coalesce(p_username, '')) ~ '^[A-Za-z0-9_]{1,18}$'
    and not exists (
      select 1
      from public.users as u
      where lower(u.username) = lower(trim(p_username))
    );
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text)
  to anon, authenticated;
