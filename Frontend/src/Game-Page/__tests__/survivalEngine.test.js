import { describe, it, expect } from 'vitest'
import { ITEM_CAP, getEligiblePerks, getHint, pickEliminated } from '../survivalEngine.js'

const settings = { maxLives: 5 }

const shortAnswer = { type: 'short_answer', prompt: 'Q', answer: 'A' }
const trueFalse = { type: 'true_false', prompt: 'Q', answer: true }
// 4 options, 1 correct: 3 wrong options, so 50/50 can be used.
const fiftyReady = { type: 'multiple_choice', prompt: 'Q', options: ['a', 'b', 'c', 'd'], correctIndexes: [0] }
// 3 options, 2 correct: only 1 wrong option, so 50/50 can't be used.
const fiftyBlocked = { type: 'multiple_choice', prompt: 'Q', options: ['a', 'b', 'c'], correctIndexes: [0, 1] }

function makeState(overrides = {}) {
  return {
    shields: 0,
    items: { fifty: 0, hint: 0 },
    maxLives: 3,
    ...overrides,
  }
}

describe('getEligiblePerks', () => {
  it('offers every perk when nothing is maxed and the set supports them all', () => {
    const perks = getEligiblePerks(makeState(), [shortAnswer, fiftyReady], settings)

    expect(perks).toEqual(['shield', 'fifty', 'hint', 'heart'])
  })

  it('still offers a shield one below the cap', () => {
    const perks = getEligiblePerks(makeState({ shields: ITEM_CAP - 1 }), [shortAnswer], settings)

    expect(perks).toContain('shield')
  })

  it('stops offering a shield once shields reach the cap', () => {
    const perks = getEligiblePerks(makeState({ shields: ITEM_CAP }), [shortAnswer], settings)

    expect(perks).not.toContain('shield')
  })

  it('stops offering 50/50 once fifty items reach the cap', () => {
    const state = makeState({ items: { fifty: ITEM_CAP, hint: 0 } })

    expect(getEligiblePerks(state, [fiftyReady], settings)).not.toContain('fifty')
  })

  it('does not offer 50/50 when no question has at least two wrong options', () => {
    const perks = getEligiblePerks(makeState(), [fiftyBlocked, trueFalse], settings)

    expect(perks).not.toContain('fifty')
  })

  it('stops offering hints once hint items reach the cap', () => {
    const state = makeState({ items: { fifty: 0, hint: ITEM_CAP } })

    expect(getEligiblePerks(state, [shortAnswer], settings)).not.toContain('hint')
  })

  it('does not offer hints when the set has no short-answer questions', () => {
    const perks = getEligiblePerks(makeState(), [fiftyReady, trueFalse], settings)

    expect(perks).not.toContain('hint')
  })

  it('stops offering hearts once max lives reaches the settings limit', () => {
    const perks = getEligiblePerks(makeState({ maxLives: 5 }), [shortAnswer], settings)

    expect(perks).not.toContain('heart')
  })

  it('offers nothing when every perk is maxed', () => {
    const state = makeState({ shields: ITEM_CAP, items: { fifty: ITEM_CAP, hint: ITEM_CAP }, maxLives: 5 })

    expect(getEligiblePerks(state, [shortAnswer, fiftyReady], settings)).toEqual([])
  })

  it('offers only shield and heart for an empty question list', () => {
    expect(getEligiblePerks(makeState(), [], settings)).toEqual(['shield', 'heart'])
  })
})

describe('pickEliminated', () => {
  it('removes two wrong options when there are three, chosen by the random roll', () => {
    expect(pickEliminated(fiftyReady, () => 0)).toEqual([1, 2])
  })

  it('never removes a correct option', () => {
    const question = { type: 'multiple_choice', options: ['a', 'b', 'c', 'd', 'e'], correctIndexes: [0, 3] }

    for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
      const eliminated = pickEliminated(question, () => roll)

      expect(eliminated).not.toContain(0)
      expect(eliminated).not.toContain(3)
    }
  })

  it('removes at most two options even when many are wrong', () => {
    const question = { type: 'multiple_choice', options: ['a', 'b', 'c', 'd', 'e', 'f'], correctIndexes: [0] }

    expect(pickEliminated(question, () => 0.5)).toHaveLength(2)
  })

  it('leaves one wrong option when there are exactly two', () => {
    const question = { type: 'multiple_choice', options: ['a', 'b', 'c'], correctIndexes: [0] }

    expect(pickEliminated(question, () => 0)).toHaveLength(1)
  })

  it('removes nothing when there is only one wrong option', () => {
    expect(pickEliminated(fiftyBlocked, () => 0)).toEqual([])
  })

  it('never removes the same option twice', () => {
    const eliminated = pickEliminated(fiftyReady, () => 0.99)

    expect(new Set(eliminated).size).toBe(eliminated.length)
  })

  it('gives the same result for the same random roll', () => {
    expect(pickEliminated(fiftyReady, () => 0.5)).toEqual(pickEliminated(fiftyReady, () => 0.5))
  })

  it('does not modify the question passed in', () => {
    const before = structuredClone(fiftyReady)
    pickEliminated(fiftyReady, () => 0)

    expect(fiftyReady).toEqual(before)
  })
})

describe('getHint', () => {
  it('shows the first letter of a plain answer', () => {
    expect(getHint({ type: 'short_answer', answer: 'paris' })).toBe('Starts with "P"')
  })

  it('reads formatted math instead of showing a backslash', () => {
    expect(getHint({ type: 'short_answer', answer: '\\(\\frac{1}{2}\\)' })).toBe('Starts with "1"')
  })

  it('keeps a superscript-led answer whole', () => {
    expect(getHint({ type: 'short_answer', answer: 'θ²' })).toBe('Starts with "Θ"')
  })
})
