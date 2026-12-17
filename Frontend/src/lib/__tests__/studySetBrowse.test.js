import { describe, it, expect } from 'vitest'
import {
  browseSets,
  cardMatchesSearch,
  describeCardTypes,
  formatAgo,
  setMatchesSearch,
} from '../studySetBrowse.js'

const sets = [
  { id: 'a', title: 'Cell biology', subject: 'Biology', tags: ['AP Bio'], cards: [1, 2], createdAt: '2026-12-01T00:00:00Z' },
  { id: 'b', title: 'algebra basics', subject: 'Math', tags: ['exam 2'], cards: [1, 2, 3], createdAt: '2026-12-05T00:00:00Z' },
  { id: 'c', title: 'World War II', subject: '', tags: [], cards: [1], createdAt: '2026-11-20T00:00:00Z', updatedAt: '2026-12-10T00:00:00Z' },
]

describe('setMatchesSearch', () => {
  it('matches every word against title, subject and tags, ignoring case', () => {
    expect(setMatchesSearch(sets[0], 'ap bio')).toBe(true)
    expect(setMatchesSearch(sets[1], 'math exam')).toBe(true)
    expect(setMatchesSearch(sets[1], 'math biology')).toBe(false)
    expect(setMatchesSearch(sets[2], '   ')).toBe(true)
  })
})

describe('browseSets', () => {
  const ids = (list) => list.map((set) => set.id)

  it('sorts by last edit, creation date, title or card count', () => {
    expect(ids(browseSets(sets, { sort: 'recent' }))).toEqual(['c', 'b', 'a'])
    expect(ids(browseSets(sets, { sort: 'newest' }))).toEqual(['b', 'a', 'c'])
    expect(ids(browseSets(sets, { sort: 'oldest' }))).toEqual(['c', 'a', 'b'])
    expect(ids(browseSets(sets, { sort: 'title' }))).toEqual(['b', 'a', 'c'])
    expect(ids(browseSets(sets, { sort: 'cards' }))).toEqual(['b', 'a', 'c'])
  })

  it('filters before sorting and leaves the original list alone', () => {
    expect(ids(browseSets(sets, { query: 'bio', sort: 'title' }))).toEqual(['a'])
    expect(ids(sets)).toEqual(['a', 'b', 'c'])
  })

  it('falls back to recently edited for an unknown sort', () => {
    expect(ids(browseSets(sets, { sort: 'nonsense' }))).toEqual(['c', 'b', 'a'])
  })
})

describe('formatAgo', () => {
  const now = Date.parse('2026-12-17T12:00:00Z')

  it('describes how long ago something happened', () => {
    expect(formatAgo(now - 20_000, now)).toBe('just now')
    expect(formatAgo(now - 5 * 60_000, now)).toBe('5 minutes ago')
    expect(formatAgo(now - 26 * 3600_000, now)).toBe('yesterday')
    expect(formatAgo(now - 15 * 24 * 3600_000, now)).toBe('2 weeks ago')
    expect(formatAgo(0, now)).toBe('')
  })
})

describe('cardMatchesSearch', () => {
  it('searches questions, answers and options, reading formatted math as text', () => {
    const fraction = { type: 'short_answer', question: 'Simplify \\(\\frac{2}{4}\\)', answer: 'one half' }
    expect(cardMatchesSearch(fraction, '2/4')).toBe(true)
    expect(cardMatchesSearch(fraction, 'half')).toBe(true)
    const choice = { type: 'multiple_choice', question: 'Pick one', options: ['Nucleus', 'Wall'], correctIndexes: [0] }
    expect(cardMatchesSearch(choice, 'nucleus')).toBe(true)
    expect(cardMatchesSearch({ type: 'true_false', question: 'Sky is blue', answer: true }, 'true')).toBe(true)
    expect(cardMatchesSearch(fraction, 'mitosis')).toBe(false)
  })
})

describe('describeCardTypes', () => {
  it('counts each type in a fixed order', () => {
    expect(
      describeCardTypes([
        { type: 'true_false' },
        { type: 'short_answer' },
        {},
        { type: 'multiple_choice' },
      ]),
    ).toBe('2 short answer · 1 multiple choice · 1 true / false')
  })
})
