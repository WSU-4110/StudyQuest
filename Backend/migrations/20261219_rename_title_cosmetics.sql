begin;

update public.shop_items set name = 'Crimson Quick' where id = 'title_lightning';
update public.shop_items set name = 'Dark Vigilante' where id = 'title_bat';

commit;
