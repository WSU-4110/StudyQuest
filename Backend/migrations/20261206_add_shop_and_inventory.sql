create table public.shop_items (
  id             text primary key,
  name           text not null,
  slot           text not null check (slot in
                   ('hat','face','back','armor','weapon','background','frame','title')),
  price          integer not null check (price >= 0),
  required_level integer not null default 1 check (required_level >= 1),
  rarity         text not null default 'common'
                 check (rarity in ('common','uncommon','rare','epic','legendary')),
  asset          text,                      -- art path under assets/avatar/cosmetics, null for titles
  active         boolean not null default true
);

create table public.inventory (
  user_id     integer not null references public.users(user_id) on delete cascade,
  item_id     text    not null references public.shop_items(id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.equipped (
  user_id integer not null references public.users(user_id) on delete cascade,
  slot    text    not null,
  item_id text    not null references public.shop_items(id),
  primary key (user_id, slot),
  foreign key (user_id, item_id) references public.inventory(user_id, item_id) on delete cascade
);

alter table public.shop_items enable row level security;
alter table public.inventory  enable row level security;
alter table public.equipped   enable row level security;

create policy shop_items_read on public.shop_items
  for select to authenticated using (active);

create policy inventory_select_own on public.inventory
  for select to authenticated
  using (user_id in (select u.user_id from public.users u where u.auth_user_id = auth.uid()));

create policy equipped_select_all on public.equipped
  for select to authenticated using (true);

create or replace function public.purchase_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid         integer;
  v_currency_id integer;
  v_item        public.shop_items%rowtype;
  v_level       integer;
  v_coins       integer;
begin
  select u.user_id, u.currency_id into v_uid, v_currency_id
  from public.users u where u.auth_user_id = auth.uid();
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select * into v_item from public.shop_items where id = p_item_id and active;
  if not found then raise exception 'Item not found'; end if;

  -- lock the wallet row so two purchases can't race
  select c.level, c.currency into v_level, v_coins
  from public.currencycosmetics c where c.currency_id = v_currency_id for update;

  if exists (select 1 from public.inventory where user_id = v_uid and item_id = p_item_id) then
    raise exception 'You already own this item';
  end if;
  if v_level < v_item.required_level then
    raise exception 'Requires level %', v_item.required_level;
  end if;
  if v_coins < v_item.price then
    raise exception 'Not enough coins';
  end if;

  update public.currencycosmetics set currency = currency - v_item.price
  where currency_id = v_currency_id;
  insert into public.inventory (user_id, item_id) values (v_uid, p_item_id);

  return jsonb_build_object('item_id', p_item_id, 'coins_left', v_coins - v_item.price);
end $$;

create or replace function public.equip_item(p_item_id text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid  integer;
  v_slot text;
begin
  select u.user_id into v_uid from public.users u where u.auth_user_id = auth.uid();
  select s.slot into v_slot
  from public.inventory i join public.shop_items s on s.id = i.item_id
  where i.user_id = v_uid and i.item_id = p_item_id;
  if v_slot is null then raise exception 'You do not own this item'; end if;

  insert into public.equipped (user_id, slot, item_id) values (v_uid, v_slot, p_item_id)
  on conflict (user_id, slot) do update set item_id = excluded.item_id;
end $$;

create or replace function public.unequip_slot(p_slot text)
returns void
language sql
security definer
set search_path to ''
as $$
  delete from public.equipped
  where slot = p_slot
    and user_id = (select u.user_id from public.users u where u.auth_user_id = auth.uid());
$$;

grant execute on function public.purchase_item(text), public.equip_item(text),
                          public.unequip_slot(text) to authenticated;

-- Starter catalog (prices and levels are placeholders to tune with the group)
insert into public.shop_items (id, name, slot, price, required_level, rarity, asset) values
  ('face_round_glasses', 'Round Glasses',    'face',  40, 1, 'common',    'face/round-glasses'),
  ('face_sunglasses',    'Sunglasses',       'face',  60, 1, 'common',    'face/sunglasses'),
  ('face_pixel_shades',  'Pixel Shades',     'face', 120, 2, 'uncommon',  'face/pixel-shades'),
  ('face_hockey_mask',   'Hockey Mask',      'face', 200, 3, 'rare',      'face/hockey-mask'),
  ('hat_headphones',     'Headphones',       'hat',   80, 1, 'uncommon',  'head/headphones'),
  ('hat_graduation_cap', 'Graduation Cap',   'hat',  150, 2, 'uncommon',  'head/graduation-cap'),
  ('hat_helicopter_hat', 'Helicopter Hat',   'hat',  250, 3, 'rare',      'head/helicopter-hat'),
  ('hat_crown',          'Crown',            'hat',  500, 5, 'legendary', 'head/crown'),
  ('back_cape',          'Hero Cape',        'back', 300, 4, 'epic',      'back/cape')
on conflict (id) do nothing;