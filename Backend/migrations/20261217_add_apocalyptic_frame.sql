insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_apocalyptic', 'Apocalyptic Frame', 'frame', 900, 7, 'legendary', 'frame/apocalyptic')
on conflict (id) do nothing;
