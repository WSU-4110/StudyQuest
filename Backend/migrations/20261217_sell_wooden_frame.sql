insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('frame_wood', 'Wooden Frame', 'frame', 150, 2, 'uncommon', 'frame/wood')
on conflict (id) do nothing;
