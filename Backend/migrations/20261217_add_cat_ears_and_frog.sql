delete from public.shop_items where id = 'hat_flame_crown';

insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('hat_cat_ears', 'Cat Ears', 'hat', 150, 2, 'uncommon', 'head/cat-ears'),
  ('hat_frog', 'Frog Head', 'hat', 300, 3, 'rare', 'head/frog')
on conflict (id) do update set name = excluded.name;
