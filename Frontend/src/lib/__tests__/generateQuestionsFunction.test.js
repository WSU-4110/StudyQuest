import { beforeAll, describe, expect, it, vi } from 'vitest'

let fn

beforeAll(async () => {
  vi.stubGlobal('Deno', { env: { get: () => undefined }, serve: () => {} })
  fn = await import('../../../../supabase/functions/generate-questions/index.ts')
})

const multipleChoice = (fields) => fn.normalizeQuestion({
  type: 'multiple_choice',
  question: 'What is the time complexity of binary search?',
  ...fields,
})

describe('responseSchema', () => {
  it('makes Gemini fill in every field, so multiple choice answers are not left out', () => {
    const item = fn.responseSchema.properties.questions.items
    expect(item.required).toEqual(
      expect.arrayContaining(['type', 'question', 'options', 'correctLetters', 'answer']),
    )
    expect(Object.keys(item.properties)).toEqual(item.required)
  })
})

describe('stripOptionLabels', () => {
  it('drops A–D labels in any common style', () => {
    expect(fn.stripOptionLabels(['A. O(n)', 'B. O(log n)'])).toEqual(['O(n)', 'O(log n)'])
    expect(fn.stripOptionLabels(['a) Quick sort', 'b) Merge sort'])).toEqual([
      'Quick sort',
      'Merge sort',
    ])
    expect(fn.stripOptionLabels(['(A) True', '(B) False'])).toEqual(['True', 'False'])
  })

  it('leaves choices alone unless every one is labeled in order', () => {
    expect(fn.stripOptionLabels(['A. thaliana', 'Zea mays'])).toEqual(['A. thaliana', 'Zea mays'])
    expect(fn.stripOptionLabels(['B. One', 'A. Two'])).toEqual(['B. One', 'A. Two'])
  })
})

describe('optionIndex', () => {
  const options = ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)']

  it('finds the exact choice first', () => {
    expect(fn.optionIndex(['A', 'B', 'AB', 'O'], 'B')).toBe(1)
    expect(fn.optionIndex(options, 'O(1)')).toBe(3)
  })

  it('ignores case, spacing and a closing period', () => {
    expect(fn.optionIndex(['Merge sort', 'Heap sort'], 'merge  sort.')).toBe(0)
  })

  it('reads a letter answer', () => {
    expect(fn.optionIndex(options, 'B')).toBe(1)
    expect(fn.optionIndex(options, '(c)')).toBe(2)
    expect(fn.optionIndex(options, 'D.')).toBe(3)
  })

  it('reads a labeled answer by its text, then by its letter', () => {
    expect(fn.optionIndex(options, 'B. O(log n)')).toBe(1)
    expect(fn.optionIndex(options, 'C) something else')).toBe(2)
  })

  it('gives up on answers that are not a choice', () => {
    expect(fn.optionIndex(options, 'E')).toBe(-1)
    expect(fn.optionIndex(options, 'linear')).toBe(-1)
    expect(fn.optionIndex(options, '')).toBe(-1)
  })
})

describe('letterIndex', () => {
  const options = ['n³', 'n log n', '2ⁿ', 'n²']

  it('reads a letter by its place in the choices', () => {
    expect(fn.letterIndex(options, 'A')).toBe(0)
    expect(fn.letterIndex(options, 'c')).toBe(2)
    expect(fn.letterIndex(options, '(D)')).toBe(3)
    expect(fn.letterIndex(options, 'C. 2^n Exponential growth exceeds polynomial growth.')).toBe(2)
  })

  it('ignores text that is not a letter', () => {
    expect(fn.letterIndex(options, '2^n')).toBe(-1)
    expect(fn.letterIndex(options, 'C(n)=C(n-1)+1')).toBe(-1)
    expect(fn.letterIndex(options, 'E')).toBe(-1)
  })
})

describe('normalizeQuestion', () => {
  it('finds the correct choice by letter even when the math was rewritten', () => {
    expect(
      fn.normalizeQuestion({
        type: 'multiple_choice',
        question: 'What is the tight asymptotic bound of f(n) = 4n³ + 2n² + 10n + 8?',
        options: ['Θ(n)', 'Θ(n²)', 'Θ(n³)', 'Θ(n⁴)'],
        correctLetters: ['C'],
        correctOptions: ['Theta(n^3)'],
      }),
    ).toMatchObject({ options: ['Θ(n)', 'Θ(n²)', 'Θ(n³)', 'Θ(n⁴)'], correctIndexes: [2] })
  })

  it('uses the answer text when the letters are empty', () => {
    expect(
      multipleChoice({ options: ['n^3', 'n log n', '2^n', 'n^2'], correctLetters: [], answer: '2^n' }),
    ).toMatchObject({ correctIndexes: [2] })
  })

  it('drops a multiple choice question that came back with choices but no answer', () => {
    expect(multipleChoice({ options: ['n^3', 'n log n', '2^n', 'n^2'] })).toBeNull()
  })

  it('matches choice text written in the letters field', () => {
    expect(multipleChoice({ options: ['O(n)', 'O(log n)'], correctLetters: ['O(log n)'] }))
      .toMatchObject({ correctIndexes: [1] })
  })

  it('keeps a multiple choice question copied with its letters and a letter answer', () => {
    expect(
      multipleChoice({
        options: ['A. O(n)', 'B. O(log n)', 'C. O(n log n)', 'D. O(1)'],
        correctOptions: ['B'],
      }),
    ).toEqual({
      type: 'multiple_choice',
      question: 'What is the time complexity of binary search?',
      options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
      correctIndexes: [1],
    })
  })

  it('falls back to "answer" when correctOptions is empty or does not match', () => {
    expect(multipleChoice({ options: ['O(n)', 'O(log n)'], correctOptions: [], answer: 'O(log n)' }))
      .toMatchObject({ correctIndexes: [1] })
    expect(multipleChoice({ options: ['O(n)', 'O(log n)'], correctOptions: ['nope'], answer: 'A' }))
      .toMatchObject({ correctIndexes: [0] })
  })

  it('keeps several correct choices in order', () => {
    expect(
      multipleChoice({ options: ['2', '3', '4', '5'], correctOptions: ['5', 'B', '2'] }),
    ).toMatchObject({ correctIndexes: [0, 1, 3] })
  })

  it('still drops a multiple choice question with no usable answer or too few choices', () => {
    expect(multipleChoice({ options: ['O(n)', 'O(log n)'], correctOptions: ['linear'] })).toBeNull()
    expect(multipleChoice({ options: ['O(n)'], correctOptions: ['O(n)'] })).toBeNull()
  })

  it('accepts T, F and an answer with a reason after it for true / false', () => {
    const trueFalse = (answer) =>
      fn.normalizeQuestion({ type: 'true_false', question: 'Merge sort is stable.', answer })
    expect(trueFalse('T')).toMatchObject({ answer: true })
    expect(trueFalse('False.')).toMatchObject({ answer: false })
    expect(trueFalse('False. It depends on the probability distribution of the inputs.'))
      .toMatchObject({ answer: false })
    expect(trueFalse('maybe')).toBeNull()
    expect(trueFalse('Fals')).toBeNull()
  })
})
