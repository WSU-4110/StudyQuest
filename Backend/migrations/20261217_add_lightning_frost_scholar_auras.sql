insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('aura_lightning', 'Lightning Aura', 'background', 500, 5, 'epic', 'aura/lightning'),
  ('aura_frost', 'Frost Aura', 'background', 300, 3, 'rare', 'aura/frost'),
  ('aura_scholar', 'Scholar Aura', 'background', 300, 3, 'rare', 'aura/scholar')
on conflict (id) do nothing;
