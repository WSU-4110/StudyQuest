insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('hat_angel_halo',  'Angel Halo',  'hat', 450, 5, 'epic', 'head/angel-halo'),
  ('hat_demon_horns', 'Demon Horns', 'hat', 450, 5, 'epic', 'head/demon-horns')
on conflict (id) do nothing;
