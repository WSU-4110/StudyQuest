insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('aura_bat', 'Bat Aura', 'background', 800, 7, 'legendary', 'aura/bat')
on conflict (id) do nothing;
