insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_omori', 'Daydream Frame', 'frame', 300, 3, 'rare', 'frame/omori')
on conflict (id) do update set
  name = excluded.name,
  price = excluded.price,
  required_level = excluded.required_level,
  rarity = excluded.rarity;
