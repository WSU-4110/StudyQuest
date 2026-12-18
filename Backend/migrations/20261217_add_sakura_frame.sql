insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_sakura', 'Sakura Frame', 'frame', 600, 5, 'epic', 'frame/sakura')
on conflict (id) do nothing;
