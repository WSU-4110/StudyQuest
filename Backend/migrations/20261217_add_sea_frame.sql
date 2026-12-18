insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_sea', 'Deep Sea Frame', 'frame', 600, 5, 'epic', 'frame/sea')
on conflict (id) do nothing;
