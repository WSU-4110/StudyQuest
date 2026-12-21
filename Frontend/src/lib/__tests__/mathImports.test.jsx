import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

vi.mock('../supabaseClient.js', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}))
vi.mock('../extractFile.js', () => ({
  extractFromFile: vi.fn(),
}))

import { supabase } from '../supabaseClient.js'
import { extractFromFile } from '../extractFile.js'
import { generateCardsFromFile } from '../generateQuestions.js'
import { findMathProblems } from '../cardMath.js'
import { splitMath } from '../mathMarkup.js'
import MathText from '../../components/MathText.jsx'

const PDF = { mimeType: 'application/pdf', data: 'JVBERi0=' }

const IMPORTS = {
  mathematics: {
    material: { kind: 'text', text: 'Calculus notes', pdf: PDF },
    cards: [
      { type: 'short_answer', question: 'Evaluate \\(\\lim_{x \\to 0} \\frac{\\sin x}{x}\\).', answer: '\\(1\\)' },
      { type: 'short_answer', question: 'Differentiate f(x) = x^3 + 2x.', answer: '3x^2 + 2' },
      {
        type: 'multiple_choice',
        question: 'Which is \\[\\int_{0}^{1} x^{2}\\,dx\\]',
        options: ['$\\frac{1}{3}$', '\\(\\frac{1}{2}\\)', '1'],
        correctIndexes: [0],
      },
      { type: 'true_false', question: 'Is \\(\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}\\)?', answer: true },
    ],
  },
  'computer science': {
    material: { kind: 'text', text: 'Algorithms lecture', pdf: PDF },
    cards: [
      {
        type: 'multiple_choice',
        question: 'Solve the recurrence T(n) = 2T(n/2) + n.',
        options: ['Θ(n)', '\\Theta(n log n)', 'O(n^2)', 'log_2 n'],
        correctIndexes: [1],
      },
      { type: 'short_answer', question: 'How many comparisons does binary search make?', answer: 'log_2 n' },
      { type: 'short_answer', question: 'In C, what does a^b compute for two ints?', answer: 'Bitwise XOR' },
      { type: 'short_answer', question: 'What is 2^{10}?', answer: '1024' },
    ],
  },
  physics: {
    material: { kind: 'text', text: 'Kinematics', pdf: PDF },
    cards: [
      { type: 'short_answer', question: 'A ball falls with g = 9.8 m/s² for 2 s. What is v?', answer: '19.6 m/s' },
      { type: 'short_answer', question: 'Write the kinetic energy of mass m at speed v.', answer: '\\(\\frac{1}{2}mv^{2}\\)' },
      { type: 'short_answer', question: 'Give v_f in terms of v_0, a and t.', answer: 'v_f = v_0 + at' },
      { type: 'true_false', question: 'Is E = mc^2 the mass–energy relation?', answer: true },
    ],
  },
  'handwritten lecture notes': {
    material: { kind: 'images', images: [{ mimeType: 'image/jpeg', data: 'abc' }], pdf: PDF },
    cards: [
      { type: 'short_answer', question: 'From the notes, solve x² − 5x + 6 = 0 for the smaller root.', answer: '2' },
      { type: 'short_answer', question: 'What is \\(\\sqrt{x^{2}}\\) for x < 0?', answer: '\\(-x\\)' },
      { type: 'short_answer', question: 'Expand (a+b)^2.', answer: 'a² + 2ab + b²' },
      { type: 'short_answer', question: 'What is \\frac{d}{dx} e^{x}?', answer: '\\(e^{x}\\)' },
    ],
  },
}

const REPAIRS = {
  'E = mc^2': 'Is \\(E = mc^{2}\\) the mass–energy relation?',
  '\\(v_{f} = v_{0}\\) + at': '\\(v_{f} = v_{0} + at\\)',
}

function mockGemini(cards) {
  supabase.functions.invoke.mockImplementation(async (_, { body }) => {
    if (body.repair) {
      return {
        data: { fixed: body.repair.map(({ text }) => REPAIRS[Object.keys(REPAIRS).find((k) => text.includes(k))] ?? text) },
        error: null,
      }
    }
    return { data: { title: 'Notes', cards }, error: null }
  })
}

const fieldsOf = (card) => [
  card.question,
  ...(typeof card.answer === 'string' ? [card.answer] : []),
  ...(card.options ?? []),
]

beforeEach(() => {
  supabase.functions.invoke.mockReset()
})
afterEach(cleanup)

describe.each(Object.entries(IMPORTS))('importing %s', (_, { material, cards }) => {
  it('sends the original PDF and returns only math that renders', async () => {
    extractFromFile.mockResolvedValue(material)
    mockGemini(cards)

    const result = await generateCardsFromFile({}, cards.length)

    expect(supabase.functions.invoke.mock.calls[0][1].body.pdf).toEqual(PDF)
    expect(result.cards).toHaveLength(cards.length)
    expect(findMathProblems(result.cards)).toEqual([])

    for (const text of result.cards.flatMap(fieldsOf)) {
      const { container } = render(<MathText text={text} />)
      expect(container.querySelector('.math-source')).toBeNull()
      expect(container.textContent).not.toContain('\\(')
      expect(container.textContent).not.toMatch(/(?<!\\)\$/)
      cleanup()
    }
  })
})

describe('formatted imports', () => {
  async function importCards(name) {
    extractFromFile.mockResolvedValue(IMPORTS[name].material)
    mockGemini(IMPORTS[name].cards)
    return (await generateCardsFromFile({}, IMPORTS[name].cards.length)).cards
  }

  it('formats simple powers and complex equations in mathematics', async () => {
    const cards = await importCards('mathematics')
    expect(cards[1]).toMatchObject({
      question: 'Differentiate \\(f(x) = x^{3} + 2x\\).',
      answer: '\\(3x^{2} + 2\\)',
    })
    expect(cards[2].options[0]).toBe('\\(\\frac{1}{3}\\)')
    expect(splitMath(cards[2].question)[1]).toMatchObject({ display: true })
  })

  it('formats recurrences and logarithms in computer science, but not code', async () => {
    const cards = await importCards('computer science')
    expect(cards[0].question).toBe('Solve the recurrence \\(T(n) = 2T(n/2) + n\\).')
    expect(cards[0].options).toEqual([
      'Θ(n)',
      '\\(\\Theta(n \\log n)\\)',
      '\\(O(n^{2})\\)',
      '\\(\\log_{2} n\\)',
    ])
    expect(cards[1].answer).toBe('\\(\\log_{2} n\\)')
    expect(cards[2].question).toBe('In C, what does a^b compute for two ints?')
    expect(cards[3].question).toBe('What is \\(2^{10}\\)?')
  })

  it('formats physics symbols, keeps units as text and repairs unclear notation', async () => {
    const cards = await importCards('physics')
    expect(cards[0].question).toBe('A ball falls with g = 9.8 m/s² for 2 s. What is v?')
    expect(cards[2].answer).toBe('\\(v_{f} = v_{0} + at\\)')
    expect(cards[3].question).toBe('Is \\(E = mc^{2}\\) the mass–energy relation?')
    const repairCall = supabase.functions.invoke.mock.calls.find(([, { body }]) => body.repair)
    expect(repairCall[1].body.repair.map(({ text }) => text)).toEqual([
      '\\(v_{f} = v_{0}\\) + at',
      'Is E = mc^2 the mass–energy relation?',
    ])
  })

  it('formats math read from handwritten notes', async () => {
    const cards = await importCards('handwritten lecture notes')
    expect(cards[0].question).toBe(
      'From the notes, solve \\(x^{2} − 5x + 6 = 0\\) for the smaller root.',
    )
    expect(cards[2]).toMatchObject({
      question: 'Expand \\((a+b)^{2}\\).',
      answer: '\\(a^{2} + 2ab + b^{2}\\)',
    })
    expect(cards[3].question).toBe('What is \\(\\frac{d}{dx}\\) \\(e^{x}\\)?')
  })
})
