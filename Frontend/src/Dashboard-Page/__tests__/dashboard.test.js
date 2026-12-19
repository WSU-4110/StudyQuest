import { describe, it, expect } from 'vitest'
import {
  buildRecentSets,
  countDayStreak,
  formatCardCount,
  getDiscoverUrl,
  getDisplayName,
  getSetTimestamp,
  JUMP_SCENES,
  jumpTitleSize,
  pickJumpScenes,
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

describe('jumpTitleSize', () => {
  it('keeps short titles large', () => {
    expect(jumpTitleSize('Biology')).toBe('large')
    expect(jumpTitleSize('World History Unit 4 Review')).toBe('large')
  })

  it('steps the size down as the title gets longer', () => {
    expect(jumpTitleSize('Introduction to Organic Chemistry: Alkanes and Alkenes')).toBe('medium')
    expect(
      jumpTitleSize(
        'CSC 3110 - Algorithm Analysis, Summations, Recurrences, Brute Force, DFS & BFS',
      ),
    ).toBe('small')
  })

  it('ignores padding spaces and copes with a missing title', () => {
    expect(jumpTitleSize(`  Biology${' '.repeat(80)}`)).toBe('large')
    expect(jumpTitleSize(undefined)).toBe('large')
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

describe('countDayStreak', () => {
  const now = new Date(2026, 11, 8, 15, 0)
  const at = (day, hour = 12) => ({ completed_at: new Date(2026, 11, day, hour).toISOString() })

  it('counts consecutive days ending today', () => {
    expect(countDayStreak([at(8), at(7), at(7, 9), at(6)], now)).toBe(3)
  })

  it('still counts when the last play was yesterday', () => {
    expect(countDayStreak([at(7), at(6)], now)).toBe(2)
  })

  it('stops at a missed day', () => {
    expect(countDayStreak([at(8), at(6), at(5)], now)).toBe(1)
    expect(countDayStreak([at(5)], now)).toBe(0)
  })

  it('handles no attempts and bad dates', () => {
    expect(countDayStreak([], now)).toBe(0)
    expect(countDayStreak(null, now)).toBe(0)
    expect(countDayStreak([{ completed_at: 'nope' }], now)).toBe(0)
  })
})

describe('getDiscoverUrl', () => {
  it('puts the trimmed search in the address', () => {
    expect(getDiscoverUrl('  cell biology ')).toBe('/discover?q=cell+biology')
    expect(getDiscoverUrl('C++ & Java?')).toBe('/discover?q=C%2B%2B+%26+Java%3F')
  })

  it('opens Discover without a search when empty', () => {
    expect(getDiscoverUrl('')).toBe('/discover')
    expect(getDiscoverUrl('   ')).toBe('/discover')
    expect(getDiscoverUrl(undefined)).toBe('/discover')
  })
})

describe('pickJumpScenes', () => {
  const item = (id) => ({ set: { id } })

  it('gives each set the same scene every time', () => {
    const items = [item('a1'), item('b2'), item('c3')]
    expect(pickJumpScenes(items)).toEqual(pickJumpScenes(items))
    expect(pickJumpScenes([item('b2')])[0]).toBe(pickJumpScenes([item('b2')])[0])
  })

  it('never repeats a scene among the cards shown', () => {
    const ids = ['x', 'y', 'z', 'w', 'uuid-1', 'uuid-2', 'uuid-3', 'uuid-4']
    for (let start = 0; start + 4 <= ids.length; start += 1) {
      const scenes = pickJumpScenes(ids.slice(start, start + 4).map(item))
      expect(new Set(scenes).size).toBe(4)
    }
  })

  it('only returns known scenes and copes with more cards than scenes', () => {
    const scenes = pickJumpScenes(['a', 'b', 'c', 'd', 'e', 'f'].map(item))
    expect(scenes).toHaveLength(6)
    for (const scene of scenes) expect(JUMP_SCENES).toContain(scene)
  })

  it('handles an empty list', () => {
    expect(pickJumpScenes([])).toEqual([])
    expect(pickJumpScenes(null)).toEqual([])
  })
})
