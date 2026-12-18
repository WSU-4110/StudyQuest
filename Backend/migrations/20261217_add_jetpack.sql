insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('back_jetpack', 'Jetpack', 'back', 500, 5, 'epic', 'back/jetpack')
on conflict (id) do nothing;
