insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('face_blush_stickers', 'Blush Stickers', 'face', 50, 1, 'common', 'face/blush-stickers'),
  ('face_eye_patch', 'Eye Patch', 'face', 100, 2, 'uncommon', 'face/eye-patch'),
  ('face_heart_glasses', 'Heart Glasses', 'face', 120, 2, 'uncommon', 'face/heart-glasses')
on conflict (id) do nothing;
