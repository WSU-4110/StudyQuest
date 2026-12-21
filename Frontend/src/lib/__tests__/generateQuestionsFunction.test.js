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

describe('math repair', () => {
  it('limits how many items and how much text is sent', () => {
    const items = fn.repairItems(
      Array.from({ length: 60 }, () => ({ text: 'x'.repeat(3000), problems: Array(9).fill('p') })),
    )
    expect(items).toHaveLength(40)
    expect(items[0].text).toHaveLength(2000)
    expect(items[0].problems).toHaveLength(5)
    expect(fn.repairItems([{}])).toEqual([{ text: '', problems: [] }])
  })

  it('asks for one fixed string per item without guessing', () => {
    const prompt = fn.repairPrompt([{ text: 'E = mc^2', problems: ['unclear'] }])
    expect(prompt).toContain('exactly 1 strings')
    expect(prompt).toContain('rather than guessing')
    expect(prompt).toContain('[{"text":"E = mc^2","problems":["unclear"]}]')
    expect(fn.repairSchema.required).toEqual(['fixed'])
  })

  it('tells Gemini to write all math as delimited LaTeX', () => {
    expect(fn.MATH_RULES).toContain('between \\( and \\)')
    expect(fn.MATH_RULES).toContain('between \\[ and \\]')
    expect(fn.MATH_RULES).toContain('\\(\\log_{2} n\\)')
    expect(fn.MATH_RULES).not.toContain('Unicode')
  })
})

describe('visuals', () => {
  const visual = { page: 2, box: [100, 50.4, 400, 950], kind: 'code', text: '  for i in x:\n    print(i)' }

  it('makes Gemini answer for visuals on every question', () => {
    const item = fn.responseSchema.properties.questions.items
    expect(item.required).toContain('visuals')
    expect(item.properties.visuals.items.properties.kind.enum).toEqual(fn.VISUAL_KINDS)
  })

  it('keeps valid visuals on the card and rounds their boxes', () => {
    expect(
      fn.normalizeQuestion({ type: 'short_answer', question: 'What does the code shown print?', answer: '1', visuals: [visual] }),
    ).toEqual({
      type: 'short_answer',
      question: 'What does the code shown print?',
      answer: '1',
      visuals: [{ page: 2, box: [100, 50, 400, 950], kind: 'code', text: 'for i in x:\n    print(i)' }],
    })
  })

  it('drops bad boxes and pages, labels unknown kinds and leaves plain questions alone', () => {
    const bad = [
      { ...visual, page: 0 },
      { ...visual, box: [100, 50, 50, 950] },
      { ...visual, box: [0, 0, 1001, 10] },
      { ...visual, box: [1, 2, 3] },
    ]
    expect(fn.normalizeVisuals(bad)).toEqual([])
    expect(fn.normalizeVisuals([{ ...visual, kind: 'photo', text: '' }])).toEqual([{ page: 2, box: [100, 50, 400, 950], kind: 'figure' }])
    expect(fn.normalizeVisuals(Array(9).fill(visual))).toHaveLength(4)
    expect(fn.normalizeQuestion({ type: 'short_answer', question: 'Q?', answer: 'A', visuals: [] })).toEqual({
      type: 'short_answer',
      question: 'Q?',
      answer: 'A',
    })
  })

  it('tells Gemini where content goes and to keep answers out of it', () => {
    expect(fn.VISUAL_RULES).toContain('[ymin, xmin, ymax, xmax]')
    expect(fn.VISUAL_RULES).toContain('Never box an answer key')
    expect(fn.NO_VISUALS).toContain('empty list')
  })
})

describe('locating visuals', () => {
  it('limits how many questions and how much text is sent', () => {
    const questions = fn.locateItems(Array.from({ length: 30 }, () => ' ' + 'q'.repeat(3000)))
    expect(questions).toHaveLength(20)
    expect(questions[0]).toHaveLength(2000)
    expect(fn.locateItems([null])).toEqual([''])
  })

  it('asks for one list of visuals per question, next to the question and never the answer', () => {
    const prompt = fn.locatePrompt(['For the following algorithm, count the comparisons.'])
    expect(prompt).toContain('exactly 1 items')
    expect(prompt).toContain('[ymin, xmin, ymax, xmax]')
    expect(prompt).toContain('Never box an answer key')
    expect(prompt).toContain('right next to where the question appears')
    expect(prompt).toContain('["For the following algorithm, count the comparisons."]')
    expect(fn.locateSchema.properties.found.items.properties.visuals.items.properties.kind.enum).toEqual(fn.VISUAL_KINDS)
  })

  it('tells Gemini to attach code and tables even when their text could be copied', () => {
    expect(fn.VISUAL_RULES).toContain('even when its text could be copied')
  })
})
