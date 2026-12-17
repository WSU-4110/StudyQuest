import { describe, it, expect } from 'vitest'
import { cardProblem, describeUnfinished, isCardBlank, moveItem } from '../cardEditing.js'

describe('isCardBlank', () => {
  it('is true only for cards nobody has typed in', () => {
    expect(isCardBlank({ type: 'short_answer', question: ' ', answer: '' })).toBe(true)
    expect(isCardBlank({ type: 'true_false', question: '', answer: true })).toBe(true)
    expect(isCardBlank({ type: 'multiple_choice', question: '', options: ['', ''] })).toBe(true)
    expect(isCardBlank({ type: 'short_answer', question: '', answer: 'x' })).toBe(false)
    expect(isCardBlank({ type: 'multiple_choice', question: '', options: ['a', ''] })).toBe(false)
    expect(isCardBlank({ type: 'short_answer', question: '', answer: '', imagePath: 'u/p.jpg' })).toBe(false)
  })
})

describe('cardProblem', () => {
  it('says what a card still needs', () => {
    expect(cardProblem({ type: 'short_answer', question: '', answer: 'x' })).toBe('add a question')
    expect(cardProblem({ type: 'short_answer', question: 'Q', answer: ' ' })).toBe('add an answer')
    expect(
      cardProblem({ type: 'multiple_choice', question: 'Q', options: ['a', ''], correctIndexes: [0] }),
    ).toBe('fill in at least two options')
    expect(
      cardProblem({ type: 'multiple_choice', question: 'Q', options: ['a', 'b', ''], correctIndexes: [2] }),
    ).toBe('tick a filled-in option as correct')
  })

  it('returns null for finished cards', () => {
    expect(cardProblem({ type: 'short_answer', question: 'Q', answer: 'A' })).toBeNull()
    expect(cardProblem({ type: 'true_false', question: 'Q', answer: false })).toBeNull()
    expect(
      cardProblem({ type: 'multiple_choice', question: 'Q', options: ['a', 'b'], correctIndexes: [1] }),
    ).toBeNull()
  })
})

describe('moveItem', () => {
  it('moves one item and returns a new list', () => {
    const list = ['a', 'b', 'c']
    expect(moveItem(list, 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c'])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  it('ignores moves past either end', () => {
    const list = ['a', 'b']
    expect(moveItem(list, 0, -1)).toBe(list)
    expect(moveItem(list, 1, 2)).toBe(list)
  })
})

describe('describeUnfinished', () => {
  it('lists the first few cards and counts the rest', () => {
    const unfinished = [2, 4, 5, 9].map((number) => ({ number, problem: 'add an answer' }))
    expect(describeUnfinished(unfinished)).toBe(
      'Card 2: add an answer. Card 4: add an answer. Card 5: add an answer. And 1 more.',
    )
  })
})
