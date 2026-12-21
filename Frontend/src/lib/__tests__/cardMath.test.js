import { describe, expect, it } from 'vitest'
import { applyMathRepairs, cleanCardMath, findMathProblems, mathProblems } from '../cardMath.js'

describe('mathProblems', () => {
  it('finds nothing in valid math or plain text', () => {
    expect(mathProblems('Half is \\(\\frac{1}{2}\\)')).toEqual([])
    expect(mathProblems('\\[\\sum_{i=1}^{n} i\\]')).toEqual([])
    expect(mathProblems('Who wrote Hamlet?')).toEqual([])
  })

  it('reports LaTeX that KaTeX cannot read', () => {
    const [problem] = mathProblems('Find \\(\\frac{1}{\\)')
    expect(problem).toMatch(/^\\frac\{1\}\{: /)
  })

  it('reports plain notation that may be math', () => {
    expect(mathProblems('E = mc^2')).toHaveLength(1)
  })
})

describe('cleanCardMath', () => {
  it('cleans the question, answer and every option', () => {
    expect(
      cleanCardMath({ type: 'short_answer', question: 'What is n^2 for n = 3?', answer: '3^2' }),
    ).toEqual({ type: 'short_answer', question: 'What is \\(n^{2}\\) for n = 3?', answer: '\\(3^{2}\\)' })
    expect(
      cleanCardMath({
        type: 'multiple_choice',
        question: 'Cost of merge sort?',
        options: ['O(n^2)', 'O(n log n)'],
        correctIndexes: [1],
      }),
    ).toEqual({
      type: 'multiple_choice',
      question: 'Cost of merge sort?',
      options: ['\\(O(n^{2})\\)', 'O(n log n)'],
      correctIndexes: [1],
    })
  })

  it('leaves true or false answers alone', () => {
    const card = { type: 'true_false', question: 'Is 2^3 = 8?', answer: true }
    expect(cleanCardMath(card)).toEqual({ ...card, question: 'Is \\(2^{3} = 8\\)?' })
  })
})

describe('repairs', () => {
  const cards = [
    { type: 'short_answer', question: 'What is \\(\\frac{1}{\\)?', answer: '1' },
    {
      type: 'multiple_choice',
      question: 'Energy of mass m?',
      options: ['E = mc^2', 'E = m'],
      correctIndexes: [0],
    },
  ]

  it('lists each broken field with where it came from', () => {
    expect(findMathProblems(cards).map(({ cardIndex, field }) => [cardIndex, field])).toEqual([
      [0, 'question'],
      [1, 0],
    ])
  })

  it('uses a repair only when it parses and keeps the wording', () => {
    const broken = findMathProblems(cards)
    const repaired = applyMathRepairs(cards, broken, [
      'What is \\(\\frac{1}{2}\\)?',
      '\\(E = mc^{2}\\)',
    ])
    expect(repaired[0].question).toBe('What is \\(\\frac{1}{2}\\)?')
    expect(repaired[1].options).toEqual(['\\(E = mc^{2}\\)', 'E = m'])
  })

  it('keeps the original when the repair is still broken, missing or reworded', () => {
    const broken = findMathProblems(cards)
    expect(applyMathRepairs(cards, broken, ['\\(\\frac{1}{\\)', null])).toEqual(cards)
    expect(applyMathRepairs(cards, broken, ['Name a prime number.', ''])).toEqual(cards)
  })
})
