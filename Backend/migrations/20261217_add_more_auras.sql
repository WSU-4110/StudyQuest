insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('aura_flame', 'Flame Aura', 'background', 750, 6, 'legendary', 'aura/flame'),
  ('aura_holy', 'Holy Aura', 'background', 500, 5, 'epic', 'aura/holy'),
  ('aura_lovestruck', 'Lovestruck Aura', 'background', 150, 2, 'uncommon', 'aura/lovestruck')
on conflict (id) do nothing;
