import { XP_PER_LEVEL } from '../Game-Page/rewards.js'

// XP earned inside the current level, for progress bars.
// The level number itself comes from the database.
export function getLevelProgress(xp, perLevel = XP_PER_LEVEL) {
  const safeXp = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0
  const current = safeXp % perLevel
  return {
    current,
    needed: perLevel,
    percent: (current / perLevel) * 100,
  }
}
