import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  acceptAnswers,
  answersToRecheck,
  getCardType,
  generateQuiz,
  isCorrect,
  formatCorrectAnswer,
  formatResponse,
  scoreQuiz,
} from './quizLogic.js'

// Small fixtures built fresh per test so no test depends on another.
const shortQ = (overrides = {}) => ({
  id: 0,
  type: 'short_answer',
  prompt: 'Capital of France?',
  answer: 'Paris',
  ...overrides,
})
const tfQ = (overrides = {}) => ({
  id: 1,
  type: 'true_false',
  prompt: 'The sky is blue.',
  answer: true,
  ...overrides,
})
const mcQ = (overrides = {}) => ({
  id: 2,
  type: 'multiple_choice',
  prompt: 'Pick the primes',
  options: ['2', '4', '5'],
  correctIndexes: [0, 2],
  ...overrides,
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getCardType', () => {
  it('returns the type stored on the card', () => {
    expect(getCardType({ type: 'true_false' })).toBe('true_false')
    expect(getCardType({ type: 'multiple_choice' })).toBe('multiple_choice')
  })

  it('defaults to short_answer when the card has no type', () => {
    expect(getCardType({ question: 'Q', answer: 'A' })).toBe('short_answer')
  })

  it('defaults to short_answer when the type is null', () => {
    expect(getCardType({ type: null })).toBe('short_answer')
  })
})

describe('generateQuiz', () => {
  it('builds a trimmed short answer question using the card index as id', () => {
    const set = { cards: [{ question: '  Capital of France?  ', answer: '  Paris ' }] }
    expect(generateQuiz(set)).toEqual([
      { id: 0, type: 'short_answer', prompt: 'Capital of France?', answer: 'Paris' },
    ])
  })

  it('builds multiple choice and true/false questions', () => {
    const set = {
      cards: [
        { type: 'multiple_choice', question: 'Pick', options: ['a', 'b'], correctIndexes: [1] },
        { type: 'true_false', question: 'Is it?', answer: false },
      ],
    }
    expect(generateQuiz(set)).toEqual([
      { id: 0, type: 'multiple_choice', prompt: 'Pick', options: ['a', 'b'], correctIndexes: [1] },
      { id: 1, type: 'true_false', prompt: 'Is it?', answer: false },
    ])
  })

  it('supports the legacy single correctIndex field', () => {
    const set = {
      cards: [{ type: 'multiple_choice', question: 'Pick', options: ['a', 'b'], correctIndex: 1 }],
    }
    expect(generateQuiz(set)[0].correctIndexes).toEqual([1])
  })

  it('skips cards that cannot be scored', () => {
    const set = {
      cards: [
        { question: '   ', answer: 'x' }, // blank prompt
        { question: 'Q', answer: '   ' }, // blank answer
        { type: 'multiple_choice', question: 'Q', options: ['only one'], correctIndexes: [0] },
        { type: 'multiple_choice', question: 'Q', options: ['a', 'b'], correctIndexes: [] },
        { type: 'true_false', question: 'Q', answer: 'true' }, // not a boolean
      ],
    }
    expect(generateQuiz(set)).toEqual([])
  })

  it('keeps the original card position as the id after a skipped card', () => {
    const set = {
      cards: [
        { question: '', answer: 'x' },
        { question: 'Valid?', answer: 'yes' },
      ],
    }
    expect(generateQuiz(set)[0].id).toBe(1)
  })

  it('returns an empty array for a missing study set or missing cards', () => {
    expect(generateQuiz(undefined)).toEqual([])
    expect(generateQuiz(null)).toEqual([])
    expect(generateQuiz({})).toEqual([])
  })

  it('keeps the original order when shuffle is off', () => {
    const set = {
      cards: [
        { question: 'A', answer: '1' },
        { question: 'B', answer: '2' },
        { question: 'C', answer: '3' },
      ],
    }
    expect(generateQuiz(set).map((q) => q.id)).toEqual([0, 1, 2])
  })

  it('shuffles deterministically when Math.random is mocked and keeps every question', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const set = {
      cards: [
        { question: 'A', answer: '1' },
        { question: 'B', answer: '2' },
        { question: 'C', answer: '3' },
      ],
    }
    const ids = generateQuiz(set, { shuffle: true }).map((q) => q.id)
    expect(ids).toEqual([1, 2, 0])
    expect([...ids].sort()).toEqual([0, 1, 2])
  })
})

describe('isCorrect', () => {
  it('accepts a short answer ignoring case and surrounding whitespace', () => {
    expect(isCorrect(shortQ(), '  pARIS ')).toBe(true)
  })

  it('rejects a wrong or missing short answer', () => {
    expect(isCorrect(shortQ(), 'London')).toBe(false)
    expect(isCorrect(shortQ(), undefined)).toBe(false)
    expect(isCorrect(shortQ(), '')).toBe(false)
  })

  it('grades true/false with a strict boolean comparison', () => {
    expect(isCorrect(tfQ({ answer: true }), true)).toBe(true)
    expect(isCorrect(tfQ({ answer: false }), false)).toBe(true)
    expect(isCorrect(tfQ({ answer: true }), false)).toBe(false)
    expect(isCorrect(tfQ({ answer: true }), 'true')).toBe(false)
  })

  it('accepts multiple choice answers regardless of pick order', () => {
    expect(isCorrect(mcQ(), [2, 0])).toBe(true)
  })

  it('rejects partial, extra, or missing multiple choice picks', () => {
    expect(isCorrect(mcQ(), [0])).toBe(false)
    expect(isCorrect(mcQ(), [0, 1, 2])).toBe(false)
    expect(isCorrect(mcQ(), [])).toBe(false)
    expect(isCorrect(mcQ(), undefined)).toBe(false)
  })

  it('does not modify the question while grading', () => {
    const question = mcQ({ correctIndexes: [2, 0] })
    isCorrect(question, [0, 2])
    expect(question.correctIndexes).toEqual([2, 0])
  })

  it('returns false for an unknown question type', () => {
    expect(isCorrect({ type: 'essay', answer: 'x' }, 'x')).toBe(false)
  })
})

describe('formatCorrectAnswer', () => {
  it('shows True or False for true/false questions', () => {
    expect(formatCorrectAnswer(tfQ({ answer: true }))).toBe('True')
    expect(formatCorrectAnswer(tfQ({ answer: false }))).toBe('False')
  })

  it('joins the correct option texts for multiple choice', () => {
    expect(formatCorrectAnswer(mcQ())).toBe('2, 5')
  })

  it('returns the stored answer for short answer questions', () => {
    expect(formatCorrectAnswer(shortQ())).toBe('Paris')
  })
})

describe('formatResponse', () => {
  it('shows "No answer" for undefined, null, or empty responses', () => {
    expect(formatResponse(shortQ(), undefined)).toBe('No answer')
    expect(formatResponse(shortQ(), null)).toBe('No answer')
    expect(formatResponse(shortQ(), '')).toBe('No answer')
  })

  it('shows True or False, including a false response, for true/false', () => {
    expect(formatResponse(tfQ(), true)).toBe('True')
    expect(formatResponse(tfQ(), false)).toBe('False')
  })

  it('joins the picked option texts for multiple choice', () => {
    expect(formatResponse(mcQ(), [1, 2])).toBe('4, 5')
  })

  it('shows "No answer" when no multiple choice option was picked', () => {
    expect(formatResponse(mcQ(), [])).toBe('No answer')
  })

  it('returns the typed text for short answer', () => {
    expect(formatResponse(shortQ(), 'Paris')).toBe('Paris')
  })
})

describe('scoreQuiz', () => {
  const questions = () => [shortQ({ id: 0 }), tfQ({ id: 1 }), mcQ({ id: 2, correctIndexes: [1] })]

  it('counts correct answers and rounds the percentage', () => {
    const responses = { 0: 'paris', 1: false, 2: [1] }
    const result = scoreQuiz(questions(), responses)
    expect(result.score).toBe(2)
    expect(result.total).toBe(3)
    expect(result.percent).toBe(67)
  })

  it('returns one result per question with its response and correctness', () => {
    const responses = { 0: 'paris', 1: false, 2: [1] }
    const { results } = scoreQuiz(questions(), responses)
    expect(results).toHaveLength(3)
    expect(results[0]).toMatchObject({ response: 'paris', correct: true })
    expect(results[1]).toMatchObject({ response: false, correct: false })
  })

  it('gives 100 percent when every answer is correct', () => {
    const responses = { 0: 'Paris', 1: true, 2: [1] }
    expect(scoreQuiz(questions(), responses).percent).toBe(100)
  })

  it('scores 0 when nothing was answered', () => {
    const result = scoreQuiz(questions(), {})
    expect(result.score).toBe(0)
    expect(result.percent).toBe(0)
  })

  it('returns zeros instead of dividing by zero for an empty quiz', () => {
    expect(scoreQuiz([], {})).toEqual({ score: 0, total: 0, percent: 0, results: [] })
  })
})
describe('answersToRecheck', () => {
  it('returns only wrong, non-empty short answers', () => {
    const questions = [
      shortQ({ id: 0 }),
      shortQ({ id: 1 }),
      shortQ({ id: 2 }),
      tfQ({ id: 3 }),
    ]
    const scored = scoreQuiz(questions, { 0: 'paris', 1: 'City of Light', 2: '  ', 3: false })
    expect(answersToRecheck(scored).map((r) => r.question.id)).toEqual([1])
  })
})

describe('acceptAnswers', () => {
  it('marks the given questions correct and recounts the score', () => {
    const questions = [shortQ({ id: 0 }), shortQ({ id: 1 })]
    const scored = scoreQuiz(questions, { 0: 'City of Light', 1: 'London' })
    const updated = acceptAnswers(scored, [0])
    expect(updated.score).toBe(1)
    expect(updated.percent).toBe(50)
    expect(updated.results[0]).toMatchObject({ correct: true, acceptedByAi: true })
    expect(updated.results[1].correct).toBe(false)
  })

  it('returns the same result when nothing is accepted', () => {
    const scored = scoreQuiz([shortQ()], { 0: 'London' })
    expect(acceptAnswers(scored, [])).toBe(scored)
  })
})

describe('generateQuiz pictures', () => {
  it('keeps a card picture on the question', () => {
    const [question] = generateQuiz({
      cards: [{ type: 'short_answer', question: 'Name it', answer: 'x', imagePath: 'u/p.jpg' }],
    })
    expect(question.imagePath).toBe('u/p.jpg')
  })
})
