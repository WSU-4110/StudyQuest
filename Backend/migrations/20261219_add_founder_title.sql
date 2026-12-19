begin;

insert into public.shop_items (id, name, slot, price, required_level, rarity, asset, active) values
  ('title_founder', 'Founder', 'title', 0, 1, 'legendary', 'title/founder', false)
on conflict (id) do nothing;

drop policy if exists shop_items_read on public.shop_items;

create policy shop_items_read on public.shop_items
  for select to authenticated
  using (
    active
    or id in (
      select i.item_id
      from public.inventory i
      join public.users u on u.user_id = i.user_id
      where u.auth_user_id = auth.uid()
    )
  );

insert into public.inventory (user_id, item_id)
select u.user_id, 'title_founder'
from public.users u
where u.user_id in (2, 3, 4, 5, 6, 7)
on conflict (user_id, item_id) do nothing;

commit;
