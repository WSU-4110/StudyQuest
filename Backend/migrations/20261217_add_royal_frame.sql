insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_royal', 'Royal Frame', 'frame', 1000, 8, 'legendary', 'frame/royal')
on conflict (id) do nothing;
