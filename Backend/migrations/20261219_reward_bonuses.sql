-- Players earn more coins the higher their level: +0.4% per level above 1,
-- capped at +20% (level 51). They earn more XP on a day streak: +2% per day
-- after the first, capped at +20% (11 days). The function now also returns
-- what it awarded, so the return type changes and the old function is dropped
-- first.

drop function if exists public.award_activity_rewards(
  uuid, text, integer, integer
);

create function public.award_activity_rewards(
  p_completion_id uuid,
  p_activity_type text,
  p_xp integer,
  p_currency integer
)
returns table (
  xp integer,
  level integer,
  currency integer,
  currency_earned integer,
  xp_earned integer,
  streak_days integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_currency_id integer;
  v_level integer;
  v_earned integer;
  v_today date := (now() at time zone 'UTC')::date;
  v_streak integer;
  v_xp_earned integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_completion_id is null
     or p_activity_type is null
     or p_activity_type not in ('quiz', 'game') then
    raise exception 'Invalid activity';
  end if;

  if p_xp is null or p_currency is null
     or p_xp < 0 or p_currency < 0
     or p_xp > 500 or p_currency > 100 then
    raise exception 'Invalid reward amounts';
  end if;

  select c.currency_id, c.level
    into v_currency_id, v_level
  from public.users as u
  join public.currencycosmetics as c
    on c.currency_id = u.currency_id
  where u.auth_user_id = v_uid
  for update of c;

  if not found then
    raise exception 'No profile found for this user';
  end if;

  -- Coin bonus: 0.4% for each level above 1, up to +20% at level 51.
  -- Must match coinBonusPercent in Frontend/src/lib/playerStats.js.
  v_earned := p_currency
    + p_currency * least(greatest(v_level - 1, 0), 50) * 4 / 1000;

  -- Day streak: today plus the days in a row before it (UTC) that have a
  -- rewarded quiz or game.
  select 1 + count(*)
    into v_streak
  from (
    select days.d, row_number() over (order by days.d desc) as rn
    from (
      select distinct (rc.completed_at at time zone 'UTC')::date as d
      from public.reward_completions as rc
      where rc.auth_user_id = v_uid
        and rc.completed_at >= now() - interval '366 days'
    ) as days
    where days.d < v_today
  ) as ranked
  where ranked.d = v_today - ranked.rn::integer;

  -- XP bonus: 2% for each streak day after the first, up to +20% at 11 days.
  -- Must match xpBonusPercent in Frontend/src/lib/playerStats.js.
  v_xp_earned := p_xp
    + p_xp * least(greatest(v_streak - 1, 0), 10) * 2 / 100;

  insert into public.reward_completions (
    completion_id,
    auth_user_id,
    activity_type,
    xp_awarded,
    currency_awarded
  )
  values (
    p_completion_id,
    v_uid,
    p_activity_type,
    v_xp_earned,
    v_earned
  )
  on conflict (completion_id) do nothing;

  if not found then
    raise exception 'Rewards already claimed for this completion';
  end if;

  return query
  update public.currencycosmetics as c
  set xp = c.xp + v_xp_earned,
      currency = c.currency + v_earned,
      level = 1 + (c.xp + v_xp_earned) / 500
  where c.currency_id = v_currency_id
  returning c.xp, c.level, c.currency, v_earned, v_xp_earned, v_streak;
end;
$$;

revoke all on function public.award_activity_rewards(
  uuid, text, integer, integer
) from public, anon;

grant execute on function public.award_activity_rewards(
  uuid, text, integer, integer
) to authenticated;
