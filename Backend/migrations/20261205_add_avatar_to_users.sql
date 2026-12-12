-- Avatar customization: stores the player's character choices by name
-- (body, hair, hairColor, skin, shirt, pants, shoes). An empty object means
-- the player hasn't created an avatar yet.
alter table public.users
add column if not exists avatar jsonb not null default '{}'::jsonb;