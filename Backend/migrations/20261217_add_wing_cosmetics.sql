insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('back_angel_wings', 'Angel Wings', 'back', 750, 6, 'legendary', 'back/angel-wings'),
  ('back_demon_wings', 'Demon Wings', 'back', 750, 6, 'legendary', 'back/demon-wings')
on conflict (id) do nothing;
