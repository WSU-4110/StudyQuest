insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_celestial', 'Celestial Frame', 'frame', 850, 7, 'legendary', 'frame/celestial')
on conflict (id) do nothing;
