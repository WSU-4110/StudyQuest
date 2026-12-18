insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_frozen', 'Frozen Frame', 'frame', 600, 5, 'epic', 'frame/frozen')
on conflict (id) do nothing;
