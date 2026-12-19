begin;

insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('title_wood', 'Timberheart', 'title', 150, 2, 'uncommon', 'title/wood'),
  ('title_gothic', 'Gravekeeper', 'title', 500, 5, 'epic', 'title/gothic'),
  ('title_royal', 'Monarch', 'title', 800, 8, 'legendary', 'title/royal'),
  ('title_noob', 'Certified Noob', 'title', 800, 6, 'legendary', 'title/noob'),
  ('title_celestial', 'Stargazer', 'title', 800, 7, 'legendary', 'title/celestial'),
  ('title_sakura', 'Petal Dancer', 'title', 500, 5, 'epic', 'title/sakura'),
  ('title_sea', 'Tidecaller', 'title', 500, 5, 'epic', 'title/sea'),
  ('title_forest', 'Grovekeeper', 'title', 500, 5, 'epic', 'title/forest'),
  ('title_frozen', 'Frostbound', 'title', 500, 5, 'epic', 'title/frozen'),
  ('title_apocalyptic', 'Wastelander', 'title', 800, 7, 'legendary', 'title/apocalyptic'),
  ('title_omori', 'Daydreamer', 'title', 300, 3, 'rare', 'title/omori')
on conflict (id) do nothing;

commit;
