insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_noob', 'Noob Frame', 'frame', 750, 6, 'legendary', 'frame/noob')
on conflict (id) do nothing;
