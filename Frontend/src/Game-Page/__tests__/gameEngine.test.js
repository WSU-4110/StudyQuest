import { describe, it, expect } from 'vitest'
import { toQuestions, isCorrectAnswer } from '../gameEngine.js'

describe('toQuestions', () => {
  it('converts a short-answer card and trims the prompt and answer', () => {
    const cards = [{ type: 'short_answer', question: '  Capital of France? ', answer: ' Paris ' }]

    expect(toQuestions(cards)).toEqual([
      { id: 0, type: 'short_answer', prompt: 'Capital of France?', answer: 'Paris' },
    ])
  })

  it('treats a card with no type as short answer', () => {
    const [question] = toQuestions([{ question: '2 + 2?', answer: '4' }])

    expect(question.type).toBe('short_answer')
  })

  it('treats an unknown type as short answer', () => {
    const [question] = toQuestions([{ type: 'essay', question: 'Explain gravity', answer: 'Mass attracts mass' }])

    expect(question.type).toBe('short_answer')
  })

  it('converts a true/false card and keeps the boolean answer', () => {
    const cards = [{ type: 'true_false', question: 'The sky is green.', answer: false }]

    expect(toQuestions(cards)).toEqual([
      { id: 0, type: 'true_false', prompt: 'The sky is green.', answer: false },
    ])
  })

  it('converts a multiple-choice card with correctIndexes', () => {
    const cards = [
      { type: 'multiple_choice', question: 'Pick the primes', options: ['2', '4', '5'], correctIndexes: [0, 2] },
    ]

    expect(toQuestions(cards)).toEqual([
      { id: 0, type: 'multiple_choice', prompt: 'Pick the primes', options: ['2', '4', '5'], correctIndexes: [0, 2] },
    ])
  })

  it('converts an older single correctIndex into a correctIndexes array', () => {
    const cards = [{ type: 'multiple_choice', question: 'Largest planet?', options: ['Mars', 'Jupiter'], correctIndex: 1 }]

    expect(toQuestions(cards)[0].correctIndexes).toEqual([1])
  })

  it('skips cards with a blank or missing prompt', () => {
    const cards = [
      { type: 'short_answer', question: '   ', answer: 'x' },
      { type: 'short_answer', answer: 'x' },
    ]

    expect(toQuestions(cards)).toEqual([])
  })

  it('skips a short-answer card with an empty answer', () => {
    expect(toQuestions([{ type: 'short_answer', question: 'Q?', answer: '  ' }])).toEqual([])
  })

  it('skips a true/false card whose answer is not a boolean', () => {
    expect(toQuestions([{ type: 'true_false', question: 'Q?', answer: 'true' }])).toEqual([])
  })

  it('skips a multiple-choice card with fewer than two options', () => {
    const cards = [{ type: 'multiple_choice', question: 'Q?', options: ['only one'], correctIndexes: [0] }]

    expect(toQuestions(cards)).toEqual([])
  })

  it('skips a multiple-choice card with no correct answer marked', () => {
    const cards = [{ type: 'multiple_choice', question: 'Q?', options: ['a', 'b'], correctIndexes: [] }]

    expect(toQuestions(cards)).toEqual([])
  })

  it("keeps each question's original card index as its id when earlier cards are skipped", () => {
    const cards = [
      { type: 'short_answer', question: '', answer: 'skipped' },
      { type: 'short_answer', question: 'Kept?', answer: 'yes' },
    ]

    expect(toQuestions(cards)[0].id).toBe(1)
  })

  it('returns an empty array for null or undefined input', () => {
    expect(toQuestions(null)).toEqual([])
    expect(toQuestions(undefined)).toEqual([])
  })
})

describe('toQuestions pictures', () => {
  it('keeps a card picture on the question', () => {
    const [question] = toQuestions([
      { type: 'true_false', question: 'Is this a cell?', answer: true, imagePath: 'u/p.jpg' },
    ])
    expect(question.imagePath).toBe('u/p.jpg')
  })
})

describe('isCorrectAnswer', () => {
  const shortAnswer = { type: 'short_answer', answer: 'New York' }
  const trueFalse = { type: 'true_false', answer: false }
  const singleChoice = { type: 'multiple_choice', options: ['a', 'b', 'c'], correctIndexes: [1] }
  const multiChoice = { type: 'multiple_choice', options: ['a', 'b', 'c', 'd'], correctIndexes: [0, 2] }

  it('accepts a short answer regardless of case and surrounding spaces', () => {
    expect(isCorrectAnswer(shortAnswer, '  new york ')).toBe(true)
  })

  it('accepts a short answer with extra spaces between words', () => {
    expect(isCorrectAnswer(shortAnswer, 'New    York')).toBe(true)
  })

  it('rejects a wrong short answer', () => {
    expect(isCorrectAnswer(shortAnswer, 'Newark')).toBe(false)
  })

  it('rejects an empty or missing short answer', () => {
    expect(isCorrectAnswer(shortAnswer, '')).toBe(false)
    expect(isCorrectAnswer(shortAnswer, null)).toBe(false)
  })

  it('accepts the matching true/false value', () => {
    expect(isCorrectAnswer(trueFalse, false)).toBe(true)
  })

  it('rejects the opposite true/false value', () => {
    expect(isCorrectAnswer(trueFalse, true)).toBe(false)
  })

  it('rejects a true/false string instead of a boolean', () => {
    expect(isCorrectAnswer(trueFalse, 'false')).toBe(false)
  })

  it('accepts the single correct multiple-choice option', () => {
    expect(isCorrectAnswer(singleChoice, [1])).toBe(true)
  })

  it('accepts all correct options picked in any order', () => {
    expect(isCorrectAnswer(multiChoice, [2, 0])).toBe(true)
  })

  it('rejects picking only some of the correct options', () => {
    expect(isCorrectAnswer(multiChoice, [0])).toBe(false)
  })

  it('rejects picking the correct options plus an extra wrong one', () => {
    expect(isCorrectAnswer(multiChoice, [0, 1, 2])).toBe(false)
  })

  it('rejects an empty or missing multiple-choice response', () => {
    expect(isCorrectAnswer(singleChoice, [])).toBe(false)
    expect(isCorrectAnswer(singleChoice, null)).toBe(false)
  })

  it('does not reorder the response array passed in', () => {
    const response = [2, 0]
    isCorrectAnswer(multiChoice, response)

    expect(response).toEqual([2, 0])
  })

  it('returns false for an unknown question type', () => {
    expect(isCorrectAnswer({ type: 'essay', answer: 'x' }, 'x')).toBe(false)
  })
})
