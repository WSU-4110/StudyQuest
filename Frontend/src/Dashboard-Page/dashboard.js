import { getScorePercentage } from '../Home-Page/homepage.js'

// When a set was last created or edited, in ms. 0 when unknown.
export function getSetTimestamp(set) {
  const time = Date.parse(set?.updatedAt ?? set?.createdAt ?? '')
  return Number.isNaN(time) ? 0 : time
}

function findAttemptSet(attempt, studySets, setsById) {
  return (
    setsById.get(attempt.study_set_id) ??
    // Older attempts may only match by title.
    studySets.find((set) => set.title === attempt.study_set_title) ??
    null
  )
}

/**
 * The user's most recently active study sets, newest first.
 *
 * attempts must be ordered newest first (as the game_attempts query returns
 * them), so the first attempt seen for a set is its latest one. A set's
 * activity time is its latest attempt or its last edit, whichever is newer,
 * so a set created today ranks above one last played last week.
 */
export function buildRecentSets(attempts, studySets, max = 6) {
  const sets = studySets ?? []
  const setsById = new Map(sets.map((set) => [set.id, set]))
  const latestAttempt = new Map()

  for (const attempt of attempts ?? []) {
    const set = findAttemptSet(attempt, sets, setsById)
    if (set && !latestAttempt.has(set.id)) latestAttempt.set(set.id, attempt)
  }

  return sets
    .map((set) => {
      const attempt = latestAttempt.get(set.id) ?? null
      const playedAt = attempt ? Date.parse(attempt.completed_at) || 0 : 0
      return {
        set,
        lastAttempt: attempt,
        lastScore: getScorePercentage(attempt),
        activityTime: Math.max(playedAt, getSetTimestamp(set)),
      }
    })
    .sort((a, b) => b.activityTime - a.activityTime)
    .slice(0, max)
}

// Games played and the average score across scored attempts.
export function summarizeAttempts(attempts) {
  const list = attempts ?? []
  const scored = list.filter((attempt) => attempt.total > 0)
  const averageScore = scored.length
    ? Math.round(
        (scored.reduce((sum, a) => sum + a.correct / a.total, 0) /
          scored.length) *
          100,
      )
    : null

  return { played: list.length, averageScore }
}

export function formatCardCount(count) {
  return `${count} ${count === 1 ? 'card' : 'cards'}`
}

// A friendly name before the username loads, or if there is none.
export function getDisplayName(session) {
  const displayName = session?.user?.user_metadata?.display_name
  if (typeof displayName === 'string' && displayName.trim()) {
    return displayName.trim()
  }

  const email = session?.user?.email
  if (typeof email === 'string' && email.includes('@')) {
    return email.split('@')[0]
  }

  return 'adventurer'
}
