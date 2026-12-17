import { afterEach, describe, expect, it } from 'vitest'
import {
  clearDraft,
  countAnswered,
  findUnanswered,
  isAnswered,
  newAttempt,
  readDraft,
  restoreAttempt,
  writeDraft,
} from '../quizSession.js'

const questions = [
  { id: 0, type: 'short_answer', prompt: 'Powerhouse?', answer: 'Mitochondria' },
  { id: 1, type: 'multiple_choice', prompt: 'Nucleus?', options: ['A', 'B'], correctIndexes: [1] },
  { id: 2, type: 'true_false', prompt: 'Walls?', answer: true },
]

afterEach(() => sessionStorage.clear())

describe('isAnswered', () => {
  it('needs text, a pick, or true or false', () => {
    expect(isAnswered(questions[0], '  ')).toBe(false)
    expect(isAnswered(questions[0], 'x')).toBe(true)
    expect(isAnswered(questions[1], [])).toBe(false)
    expect(isAnswered(questions[1], [0])).toBe(true)
    expect(isAnswered(questions[2], undefined)).toBe(false)
    expect(isAnswered(questions[2], false)).toBe(true)
    expect(countAnswered(questions, { 0: 'x', 2: false })).toBe(2)
  })
})

describe('findUnanswered', () => {
  it('finds the next one after the given index and wraps around', () => {
    const responses = { 1: [0] }
    expect(findUnanswered(questions, responses)).toBe(0)
    expect(findUnanswered(questions, responses, 0)).toBe(2)
    expect(findUnanswered(questions, responses, 2)).toBe(0)
    expect(findUnanswered(questions, { 0: 'x', 1: [0], 2: true })).toBe(-1)
  })
})

describe('newAttempt', () => {
  it('shuffles every question, or only the ones asked for', () => {
    expect(newAttempt(questions).questions.map((q) => q.id).sort()).toEqual([0, 1, 2])
    const missed = newAttempt(questions, [2, 0])
    expect(missed.questions.map((q) => q.id).sort()).toEqual([0, 2])
    expect(missed.responses).toEqual({})
    expect(missed.flagged).toEqual([])
  })
})

describe('drafts', () => {
  it('restores order, answers and flags after a refresh', () => {
    const attempt = {
      questions: [questions[2], questions[0], questions[1]],
      responses: { 0: 'mito', 2: true },
      flagged: [1],
      completionId: 'abc',
    }
    writeDraft('s1', attempt)

    const restored = restoreAttempt(readDraft('s1'), questions)
    expect(restored.questions.map((q) => q.id)).toEqual([2, 0, 1])
    expect(restored.responses).toEqual({ 0: 'mito', 2: true })
    expect(restored.flagged).toEqual([1])
    expect(restored.completionId).toBe('abc')

    clearDraft('s1')
    expect(readDraft('s1')).toBeNull()
  })

  it('drops answers that no longer fit the question', () => {
    const restored = restoreAttempt(
      { order: [0, 1, 2], responses: { 0: 'ok', 1: [5], 2: 'yes' }, flagged: [] },
      questions,
    )
    expect(restored.responses).toEqual({ 0: 'ok' })
  })

  it('starts fresh when the set changed or nothing was done', () => {
    expect(restoreAttempt({ order: [0, 9], responses: { 0: 'x' } }, questions)).toBeNull()
    expect(restoreAttempt({ order: [0, 0], responses: { 0: 'x' } }, questions)).toBeNull()
    expect(restoreAttempt({ order: [0, 1, 2], responses: {}, flagged: [] }, questions)).toBeNull()
    expect(restoreAttempt(null, questions)).toBeNull()
  })
})
