insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_forest', 'Enchanted Forest Frame', 'frame', 550, 5, 'epic', 'frame/forest')
on conflict (id) do nothing;
