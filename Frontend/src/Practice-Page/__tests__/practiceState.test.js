import { describe, expect, it } from 'vitest'
import {
  countMarks,
  flashcardsReducer,
  missedQuestions,
  practiceReducer,
  startFlashcards,
  startPractice,
  stillLearning,
} from '../practiceState.js'

const questions = [
  { id: 0, type: 'short_answer', prompt: 'Powerhouse of the cell?', answer: 'Mitochondria' },
  {
    id: 1,
    type: 'multiple_choice',
    prompt: 'Which has a nucleus?',
    options: ['Bacteria', 'Animal cell'],
    correctIndexes: [1],
  },
  { id: 2, type: 'true_false', prompt: 'Plant cells have walls.', answer: true },
]

function run(reducer, state, ...actions) {
  return actions.reduce((current, action) => reducer(current, action), state)
}

describe('flashcards', () => {
  it('starts in set order, face up', () => {
    const state = startFlashcards(questions)
    expect(state.cards.map((card) => card.id)).toEqual([0, 1, 2])
    expect(state.position).toBe(0)
    expect(state.flipped).toBe(false)
    expect(state.done).toBe(false)
  })

  it('flips, and moving to another card turns it back over', () => {
    let state = run(flashcardsReducer, startFlashcards(questions), { type: 'flip' })
    expect(state.flipped).toBe(true)

    state = flashcardsReducer(state, { type: 'next' })
    expect(state.position).toBe(1)
    expect(state.flipped).toBe(false)

    state = run(flashcardsReducer, state, { type: 'flip' }, { type: 'prev' })
    expect(state.position).toBe(0)
    expect(state.flipped).toBe(false)
  })

  it('does not go back past the first card', () => {
    const state = flashcardsReducer(startFlashcards(questions), { type: 'prev' })
    expect(state.position).toBe(0)
  })

  it('finishes after the last card, and back returns to it', () => {
    let state = run(
      flashcardsReducer,
      startFlashcards(questions),
      { type: 'next' },
      { type: 'next' },
      { type: 'next' },
    )
    expect(state.done).toBe(true)

    state = flashcardsReducer(state, { type: 'prev' })
    expect(state.done).toBe(false)
    expect(state.position).toBe(2)
  })

  it('marks a card and moves on, then counts the marks', () => {
    const state = run(
      flashcardsReducer,
      startFlashcards(questions),
      { type: 'mark', mark: 'known' },
      { type: 'mark', mark: 'learning' },
      { type: 'next' },
    )
    expect(state.done).toBe(true)
    expect(countMarks(state)).toEqual({ known: 1, learning: 1 })
    expect(stillLearning(state).map((card) => card.id)).toEqual([1])
  })

  it('reviews only the given cards with fresh marks', () => {
    let state = run(
      flashcardsReducer,
      startFlashcards(questions),
      { type: 'mark', mark: 'learning' },
      { type: 'mark', mark: 'known' },
      { type: 'mark', mark: 'learning' },
    )
    state = flashcardsReducer(state, { type: 'restart', questions: stillLearning(state) })

    expect(state.cards.map((card) => card.id)).toEqual([0, 2])
    expect(state.marks).toEqual({})
    expect(state.done).toBe(false)
  })

  it('shuffles the same cards and can go back to set order', () => {
    const many = Array.from({ length: 30 }, (_, id) => ({ ...questions[0], id }))
    let state = run(flashcardsReducer, startFlashcards(many), { type: 'next' }, { type: 'shuffle' })

    expect(state.shuffled).toBe(true)
    expect(state.position).toBe(0)
    expect([...state.cards].map((card) => card.id).sort((a, b) => a - b)).toEqual(
      many.map((card) => card.id),
    )

    state = flashcardsReducer(state, { type: 'shuffle' })
    expect(state.shuffled).toBe(false)
    expect(state.cards.map((card) => card.id)).toEqual(many.map((card) => card.id))
  })
})

describe('free practice', () => {
  function rightAnswer(question) {
    if (question.type === 'short_answer') return question.answer
    if (question.type === 'true_false') return question.answer
    return question.correctIndexes
  }

  it('checks an answer and waits for next', () => {
    const start = startPractice(questions)
    const question = start.questions[0]
    const state = practiceReducer(start, { type: 'answer', response: rightAnswer(question) })

    expect(state.feedback.correct).toBe(true)
    expect(state.results).toHaveLength(1)
    expect(state.position).toBe(0)

    expect(practiceReducer(state, { type: 'answer', response: 'x' })).toBe(state)
  })

  it('gives up to see the answer, counted as missed', () => {
    const state = practiceReducer(startPractice(questions), { type: 'give-up' })
    expect(state.feedback).toMatchObject({ correct: false, gaveUp: true })
    expect(missedQuestions(state)).toEqual([state.questions[0]])
  })

  it('lets the player count a typed answer the checker missed', () => {
    const start = { ...startPractice(questions), questions }
    let state = practiceReducer(start, { type: 'answer', response: 'the mitochondrion organelle' })
    expect(state.feedback.correct).toBe(false)

    state = practiceReducer(state, { type: 'count-as-right' })
    expect(state.feedback).toMatchObject({ correct: true, countedByPlayer: true })
    expect(state.results[0].correct).toBe(true)
    expect(missedQuestions(state)).toEqual([])
  })

  it('only counts typed answers, not picked ones or skipped ones', () => {
    const start = { ...startPractice(questions), questions, position: 1 }
    const picked = practiceReducer(start, { type: 'answer', response: [0] })
    expect(practiceReducer(picked, { type: 'count-as-right' })).toBe(picked)

    const skipped = practiceReducer(start, { type: 'give-up' })
    expect(practiceReducer(skipped, { type: 'count-as-right' })).toBe(skipped)
  })

  it('finishes after the last question and can practice just the misses', () => {
    let state = { ...startPractice(questions), questions }
    state = run(
      practiceReducer,
      state,
      { type: 'answer', response: 'Mitochondria' },
      { type: 'next' },
      { type: 'answer', response: [0] },
      { type: 'next' },
      { type: 'give-up' },
      { type: 'next' },
    )
    expect(state.done).toBe(true)
    expect(missedQuestions(state).map((question) => question.id)).toEqual([1, 2])

    const again = practiceReducer(state, { type: 'restart', questions: missedQuestions(state) })
    expect(again.done).toBe(false)
    expect(again.results).toEqual([])
    expect(again.round).toBe(state.round + 1)
    expect(again.questions.map((question) => question.id).sort()).toEqual([1, 2])
  })

  it('needs an answer before moving on', () => {
    const start = startPractice(questions)
    expect(practiceReducer(start, { type: 'next' })).toBe(start)
  })
})
