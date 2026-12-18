insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('back_dark_cape', 'Dark Cape', 'back', 400, 5, 'epic', 'back/dark-cape')
on conflict (id) do nothing;
