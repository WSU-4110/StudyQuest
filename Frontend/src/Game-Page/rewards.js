// Caps must match public.award_activity_rewards (Backend/schema.sql).
export const MAX_XP_PER_GAME = 500
export const MAX_COINS_PER_GAME = 100
export const XP_PER_LEVEL = 500

function clamp(value, max) {
  return Math.min(Math.max(Math.floor(value), 0), max)
}

// Each mode's strategy supplies its own XP formula; the cap is shared.
// A mode may also set its coins; the rest get the default from the server call.
export function calculateRewards(mode, result) {
  const xp = mode.calculateXp(result ?? {})
  const rewards = { xp: clamp(xp, MAX_XP_PER_GAME) }
  if (mode.calculateCoins) {
    rewards.currency = clamp(mode.calculateCoins(result ?? {}), MAX_COINS_PER_GAME)
  }
  return rewards
}
