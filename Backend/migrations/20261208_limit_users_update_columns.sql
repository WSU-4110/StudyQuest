-- Players may only edit their username and bio, not IDs or join date.
-- The row-level policy still limits them to their own row.

begin;

revoke update on public.users from anon, authenticated;

grant update (username, bio) on public.users to authenticated;

commit;
