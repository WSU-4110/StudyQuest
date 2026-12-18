insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('hat_emerald_shard', 'Emerald Shard', 'hat', 900, 8, 'legendary', 'head/emerald-shard')
on conflict (id) do nothing;
