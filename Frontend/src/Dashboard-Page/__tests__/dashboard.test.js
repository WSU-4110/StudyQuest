import { describe, it, expect } from 'vitest'
import {
  buildRecentSets,
  formatCardCount,
  getDisplayName,
  getSetTimestamp,
  summarizeAttempts,
} from '../dashboard.js'

function makeSet(id, overrides = {}) {
  return {
    id,
    title: `Set ${id}`,
    cards: [],
    createdAt: '2026-11-01T00:00:00Z',
    ...overrides,
  }
}

function makeAttempt(setId, completedAt, overrides = {}) {
  return {
    study_set_id: setId,
    study_set_title: `Set ${setId}`,
    correct: 8,
    total: 10,
    completed_at: completedAt,
    ...overrides,
  }
}

const ids = (recent) => recent.map((item) => item.set.id)

describe('getSetTimestamp', () => {
  it('prefers updatedAt over createdAt', () => {
    const set = makeSet('a', { updatedAt: '2026-11-20T00:00:00Z' })

    expect(getSetTimestamp(set)).toBe(Date.parse('2026-11-20T00:00:00Z'))
  })

  it('returns 0 for a set with no valid date', () => {
    expect(getSetTimestamp({ id: 'a' })).toBe(0)
    expect(getSetTimestamp({ id: 'a', createdAt: 'not a date' })).toBe(0)
  })
})

describe('buildRecentSets', () => {
  it('orders sets by their latest activity, newest first', () => {
    const sets = [makeSet('a'), makeSet('b'), makeSet('c')]
    const attempts = [
      makeAttempt('c', '2026-11-25T00:00:00Z'),
      makeAttempt('a', '2026-11-10T00:00:00Z'),
    ]

    expect(ids(buildRecentSets(attempts, sets))).toEqual(['c', 'a', 'b'])
  })

  it('ranks a newly created set above one played longer ago', () => {
    const sets = [makeSet('old'), makeSet('new', { createdAt: '2026-11-28T00:00:00Z' })]
    const attempts = [makeAttempt('old', '2026-11-05T00:00:00Z')]

    expect(ids(buildRecentSets(attempts, sets))).toEqual(['new', 'old'])
  })

  it("uses each set's latest attempt for its score", () => {
    const sets = [makeSet('a')]
    const attempts = [
      makeAttempt('a', '2026-11-25T00:00:00Z', { correct: 9, total: 10 }),
      makeAttempt('a', '2026-11-20T00:00:00Z', { correct: 2, total: 10 }),
    ]

    const [item] = buildRecentSets(attempts, sets)

    expect(item.lastScore).toBe(90)
  })

  it('lists each set once even when it has many attempts', () => {
    const sets = [makeSet('a'), makeSet('b')]
    const attempts = [
      makeAttempt('a', '2026-11-25T00:00:00Z'),
      makeAttempt('a', '2026-11-24T00:00:00Z'),
      makeAttempt('a', '2026-11-23T00:00:00Z'),
    ]

    expect(ids(buildRecentSets(attempts, sets))).toEqual(['a', 'b'])
  })

  it('matches attempts by set id even after the set is renamed', () => {
    const sets = [makeSet('a', { title: 'Renamed set' })]
    const attempts = [makeAttempt('a', '2026-11-25T00:00:00Z', { study_set_title: 'Old name' })]

    expect(buildRecentSets(attempts, sets)[0].lastScore).toBe(80)
  })

  it('falls back to matching by title when the id is unknown', () => {
    const sets = [makeSet('a', { title: 'Biology' })]
    const attempts = [
      makeAttempt('missing-id', '2026-11-25T00:00:00Z', { study_set_title: 'Biology' }),
    ]

    expect(buildRecentSets(attempts, sets)[0].lastScore).toBe(80)
  })

  it('ignores attempts for sets that no longer exist', () => {
    const sets = [makeSet('a')]
    const attempts = [makeAttempt('deleted', '2026-11-25T00:00:00Z', { study_set_title: 'Gone' })]

    const recent = buildRecentSets(attempts, sets)

    expect(ids(recent)).toEqual(['a'])
    expect(recent[0].lastScore).toBeNull()
  })

  it('marks unplayed sets with a null score and no attempt', () => {
    const [item] = buildRecentSets([], [makeSet('a')])

    expect(item.lastScore).toBeNull()
    expect(item.lastAttempt).toBeNull()
  })

  it('returns at most max sets', () => {
    const sets = ['a', 'b', 'c', 'd'].map((id) => makeSet(id))

    expect(buildRecentSets([], sets, 2)).toHaveLength(2)
  })

  it('returns an empty list when there are no sets', () => {
    expect(buildRecentSets([makeAttempt('a', '2026-11-25T00:00:00Z')], [])).toEqual([])
    expect(buildRecentSets(null, null)).toEqual([])
  })
})

describe('summarizeAttempts', () => {
  it('counts games and averages the scores', () => {
    const attempts = [
      { correct: 10, total: 10 },
      { correct: 5, total: 10 },
    ]

    expect(summarizeAttempts(attempts)).toEqual({ played: 2, averageScore: 75 })
  })

  it('leaves attempts with no questions out of the average', () => {
    const attempts = [
      { correct: 4, total: 5 },
      { correct: 0, total: 0 },
    ]

    expect(summarizeAttempts(attempts)).toEqual({ played: 2, averageScore: 80 })
  })

  it('has no average when nothing has been played', () => {
    expect(summarizeAttempts([])).toEqual({ played: 0, averageScore: null })
    expect(summarizeAttempts(null)).toEqual({ played: 0, averageScore: null })
  })
})

describe('formatCardCount', () => {
  it('uses the singular for one card', () => {
    expect(formatCardCount(1)).toBe('1 card')
  })

  it('uses the plural otherwise', () => {
    expect(formatCardCount(0)).toBe('0 cards')
    expect(formatCardCount(14)).toBe('14 cards')
  })
})

describe('getDisplayName', () => {
  it('uses the display name when there is one', () => {
    const session = { user: { user_metadata: { display_name: '  Jordan ' }, email: 'j@x.com' } }

    expect(getDisplayName(session)).toBe('Jordan')
  })

  it('falls back to the part of the email before the @', () => {
    expect(getDisplayName({ user: { email: 'scholar42@example.com' } })).toBe('scholar42')
  })

  it("falls back to 'adventurer' with no session", () => {
    expect(getDisplayName(null)).toBe('adventurer')
  })
})
