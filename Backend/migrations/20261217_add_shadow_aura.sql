insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('aura_shadow', 'Shadow Aura', 'background', 500, 5, 'epic', 'aura/shadow')
on conflict (id) do nothing;
