insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('face_flash_mask', 'Crimson Quick', 'face', 800, 7, 'legendary', 'face/flash-mask'),
  ('face_dark_vigilante', 'Dark Vigilante', 'face', 800, 7, 'legendary', 'face/dark-vigilante')
on conflict (id) do update set name = excluded.name;
