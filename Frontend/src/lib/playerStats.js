// Must match public.award_activity_rewards (Backend/schema.sql).
const COIN_BONUS_TENTHS_PER_LEVEL = 4
const COIN_BONUS_LEVELS = 50
const XP_BONUS_PER_STREAK_DAY = 2
const XP_BONUS_DAYS = 10

const whole = (value) => (Number.isFinite(value) ? Math.floor(value) : 0)
const steps = (value, max) => Math.min(Math.max(whole(value) - 1, 0), max)

// Extra coins a player of this level earns, as a percentage.
export function coinBonusPercent(level) {
  return (steps(level, COIN_BONUS_LEVELS) * COIN_BONUS_TENTHS_PER_LEVEL) / 10
}

// Extra XP for a day streak of this length, as a percentage.
export function xpBonusPercent(streakDays) {
  return steps(streakDays, XP_BONUS_DAYS) * XP_BONUS_PER_STREAK_DAY
}

// What the server awarded, split into the base amounts and the bonuses.
export function rewardsEarned(totals, base) {
  const awarded = (key, fallback) => (Number.isInteger(totals?.[key]) ? totals[key] : fallback)
  const xp = awarded('xp_earned', base.xp)
  const currency = awarded('currency_earned', base.currency)
  return {
    xp,
    xpBonus: Math.max(xp - base.xp, 0),
    streakDays: awarded('streak_days', 0),
    currency,
    coinBonus: Math.max(currency - base.currency, 0),
  }
}
