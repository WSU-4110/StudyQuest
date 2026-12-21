import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../supabaseClient.js', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}))
vi.mock('../visualCrops.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    attachVisuals: vi.fn((...args) => actual.attachVisuals(...args)),
    openPageSource: vi.fn(),
  }
})
vi.mock('../extractFile.js', () => ({
  extractFromFile: vi.fn(async () => ({ kind: 'text', text: 'notes' })),
}))

import { supabase } from '../supabaseClient.js'
import { extractFromFile } from '../extractFile.js'
import { attachVisuals, openPageSource } from '../visualCrops.js'
import {
  BATCH_SIZE,
  MAX_COUNT,
  generateCardsFromFile,
  parseCount,
  pointsAtContent,
} from '../generateQuestions.js'

const card = (n) => ({ type: 'short_answer', question: `Question ${n}?`, answer: `A${n}` })
const range = (from, count) => Array.from({ length: count }, (_, i) => card(from + i))
const reply = (cards, title = 'Topic') => ({ data: { title, cards }, error: null })

beforeEach(() => {
  supabase.functions.invoke.mockReset()
})

describe('parseCount', () => {
  it('accepts any whole number from 1 to the maximum', () => {
    expect(parseCount('1')).toBe(1)
    expect(parseCount('37')).toBe(37)
    expect(parseCount(String(MAX_COUNT))).toBe(MAX_COUNT)
  })

  it('rejects numbers out of range', () => {
    expect(parseCount('0')).toBeNull()
    expect(parseCount('-3')).toBeNull()
    expect(parseCount(String(MAX_COUNT + 1))).toBeNull()
  })

  it('rejects blanks, decimals and text', () => {
    expect(parseCount('')).toBeNull()
    expect(parseCount('  ')).toBeNull()
    expect(parseCount('2.5')).toBeNull()
    expect(parseCount('ten')).toBeNull()
  })
})

describe('generateCardsFromFile', () => {
  it('makes one request for a small count', async () => {
    supabase.functions.invoke.mockResolvedValueOnce(reply(range(1, 10)))
    const result = await generateCardsFromFile({}, 10)
    expect(result).toEqual({ title: 'Topic', cards: range(1, 10), warning: null })
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(1)
    expect(supabase.functions.invoke.mock.calls[0][1].body).toEqual({
      text: 'notes',
      count: 10,
      avoid: [],
    })
  })

  it('splits a large count into batches and passes earlier questions to avoid', async () => {
    supabase.functions.invoke
      .mockResolvedValueOnce(reply(range(1, BATCH_SIZE)))
      .mockResolvedValueOnce(reply(range(21, BATCH_SIZE), 'Other title'))
      .mockResolvedValueOnce(reply(range(41, 5)))
    const progress = vi.fn()

    const result = await generateCardsFromFile({}, 45, progress)

    expect(result.cards).toHaveLength(45)
    expect(result.title).toBe('Topic')
    const bodies = supabase.functions.invoke.mock.calls.map(([, { body }]) => body)
    expect(bodies.map((b) => b.count)).toEqual([20, 20, 5])
    expect(bodies[1].avoid).toEqual(range(1, 20).map((c) => c.question))
    expect(progress.mock.calls).toEqual([
      [20, 45],
      [40, 45],
      [45, 45],
    ])
  })

  it('drops repeated questions and asks again to make up the shortfall', async () => {
    supabase.functions.invoke
      .mockResolvedValueOnce(reply(range(1, 20)))
      .mockResolvedValueOnce(reply([...range(1, 5), ...range(21, 15)]))
      .mockResolvedValueOnce(reply(range(36, 5)))

    const result = await generateCardsFromFile({}, 40)

    expect(result.cards.map((c) => c.question)).toEqual(
      range(1, 40).map((c) => c.question),
    )
    expect(supabase.functions.invoke.mock.calls[2][1].body.count).toBe(5)
  })

  it('stops when a batch adds no new questions', async () => {
    supabase.functions.invoke
      .mockResolvedValueOnce(reply(range(1, 20)))
      .mockResolvedValueOnce(reply(range(1, 20)))

    const result = await generateCardsFromFile({}, 60)

    expect(result.cards).toHaveLength(20)
    expect(result.warning).toBeNull()
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2)
  })

  it('keeps earlier batches and warns when a later batch fails', async () => {
    supabase.functions.invoke
      .mockResolvedValueOnce(reply(range(1, 20)))
      .mockResolvedValueOnce({
        data: null,
        error: { context: { json: async () => ({ error: 'The AI service is busy.' }) } },
      })

    const result = await generateCardsFromFile({}, 40)

    expect(result.cards).toHaveLength(20)
    expect(result.warning).toBe(
      'Only 20 of 40 questions could be generated: The AI service is busy.',
    )
  })

  it('throws when the first batch fails', async () => {
    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: { context: { json: async () => ({ error: 'Gemini could not process this material.' }) } },
    })

    await expect(generateCardsFromFile({}, 40)).rejects.toThrow(
      'Gemini could not process this material.',
    )
  })
})

describe('PDFs and math', () => {
  const pdf = { mimeType: 'application/pdf', data: 'JVBERi0=' }
  const failure = {
    data: null,
    error: { context: { json: async () => ({ error: 'Gemini could not process this material.' }) } },
  }

  it('sends the original PDF when there is one', async () => {
    extractFromFile.mockResolvedValueOnce({ kind: 'text', text: 'notes', pdf })
    supabase.functions.invoke.mockResolvedValueOnce(reply(range(1, 5)))

    await generateCardsFromFile({}, 5)

    expect(supabase.functions.invoke.mock.calls[0][1].body).toEqual({ pdf, count: 5, avoid: [] })
  })

  it('falls back to the extracted text when Gemini cannot take the PDF', async () => {
    extractFromFile.mockResolvedValueOnce({ kind: 'text', text: 'notes', pdf })
    supabase.functions.invoke
      .mockResolvedValueOnce(failure)
      .mockResolvedValueOnce(reply(range(1, 20)))
      .mockResolvedValueOnce(reply(range(21, 5)))

    const result = await generateCardsFromFile({}, 25)

    expect(result.cards).toHaveLength(25)
    const bodies = supabase.functions.invoke.mock.calls.map(([, { body }]) => body)
    expect(bodies.map((body) => Boolean(body.pdf))).toEqual([true, false, false])
    expect(bodies[1]).toEqual({ text: 'notes', count: 20, avoid: [] })
  })

  it('formats plain math and asks for a repair of broken LaTeX', async () => {
    supabase.functions.invoke
      .mockResolvedValueOnce(
        reply([
          { type: 'short_answer', question: 'What is n^2 when n = 3?', answer: '9' },
          { type: 'short_answer', question: 'Simplify \\(\\frac{2}{\\).', answer: '1' },
        ]),
      )
      .mockResolvedValueOnce({ data: { fixed: ['Simplify \\(\\frac{2}{4}\\).'] }, error: null })

    const { cards } = await generateCardsFromFile({}, 2)

    expect(cards.map((card) => card.question)).toEqual([
      'What is \\(n^{2}\\) when n = 3?',
      'Simplify \\(\\frac{2}{4}\\).',
    ])
    expect(supabase.functions.invoke.mock.calls[1][1].body.repair).toEqual([
      { text: 'Simplify \\(\\frac{2}{\\).', problems: [expect.stringMatching(/^\\frac\{2\}\{: /)] },
    ])
  })

  it('keeps the cards when the repair request fails', async () => {
    const broken = { type: 'short_answer', question: 'Simplify \\(\\frac{2}{\\).', answer: '1' }
    supabase.functions.invoke.mockResolvedValueOnce(reply([broken])).mockResolvedValueOnce(failure)

    const { cards } = await generateCardsFromFile({}, 1)

    expect(cards).toEqual([broken])
  })
})

describe('pictures', () => {
  const withVisual = {
    type: 'short_answer',
    question: 'What does the code shown print?',
    answer: '3',
    visuals: [{ page: 1, box: [100, 100, 300, 900], kind: 'code', text: 'print(3)' }],
  }

  it('crops pictures for a signed-in user', async () => {
    const cropped = { ...withVisual, visuals: undefined, images: [{ path: 'u/1.png' }], imagePath: 'u/1.png' }
    delete cropped.visuals
    attachVisuals.mockResolvedValueOnce([cropped])
    openPageSource.mockResolvedValueOnce({ pageCount: 1 })
    supabase.functions.invoke.mockResolvedValueOnce(reply([withVisual]))
    const onStatus = vi.fn()

    const { cards } = await generateCardsFromFile({}, 1, undefined, { userId: 'user-1', onStatus })

    expect(cards).toEqual([cropped])
    expect(attachVisuals.mock.calls[0][0]).toEqual([withVisual])
    expect(attachVisuals.mock.calls[0][1].source).toEqual({ pageCount: 1 })
    expect(onStatus).toHaveBeenCalledWith('Cropping pictures from your file…')
  })

  it('drops visuals without cropping when nobody is signed in', async () => {
    supabase.functions.invoke.mockResolvedValueOnce(reply([withVisual]))

    const { cards } = await generateCardsFromFile({}, 1)

    expect(openPageSource).not.toHaveBeenCalled()
    expect(attachVisuals.mock.calls[0][0]).toEqual([{ ...withVisual, visuals: [] }])
    expect(cards[0]).not.toHaveProperty('visuals')
  })
})

describe('finding missed pictures', () => {
  const pdf = { mimeType: 'application/pdf', data: 'JVBERi0x' }
  const question = (text) => ({ type: 'short_answer', question: text, answer: 'x' })
  const countPairs = question('For the following nonrecursive algorithm, identify the basic operation.')
  const plain = question('Which structure is typically used for breadth-first search?')
  const box = { page: 2, box: [348, 79, 533, 923], kind: 'pseudocode', text: 'Algorithm CountPairs' }

  it('picks out questions that point at content in the material', () => {
    const asks = [
      'For the following nonrecursive algorithm, identify the basic operation.',
      'For the following recursive algorithm, give the base case and recurrence.',
      'Give the BFS discovery order of the directed graph below.',
      'Which parent-child relationship violates the max-heap property in the tree below?',
      "Use Kruskal's algorithm on the undirected weighted graph.",
      "Using Horspool's shift table and current alignment below, what is the next shift?",
      'What does this code print?',
    ]
    const plainAsks = [
      'Which function grows the fastest as n approaches infinity?',
      'Which expression evaluates the summation?',
      'Which structure is typically used for breadth-first search?',
      'Evaluate the following limit.',
    ]
    for (const ask of asks) expect(pointsAtContent(question(ask)), ask).toBe(true)
    for (const ask of plainAsks) expect(pointsAtContent(question(ask)), ask).toBe(false)
    expect(pointsAtContent({ ...countPairs, visuals: [box] })).toBe(false)
  })

  it('asks Gemini where the content is for questions that came back without a picture', async () => {
    extractFromFile.mockResolvedValueOnce({ kind: 'text', text: 'notes', pdf })
    openPageSource.mockResolvedValueOnce({ pageCount: 5 })
    attachVisuals.mockImplementationOnce(async (cards) => cards)
    supabase.functions.invoke
      .mockResolvedValueOnce(reply([countPairs, plain]))
      .mockResolvedValueOnce({ data: { visuals: [[box]] }, error: null })
    const onStatus = vi.fn()

    const { cards } = await generateCardsFromFile({}, 2, undefined, { userId: 'user-1', onStatus })

    expect(supabase.functions.invoke.mock.calls[1][1].body).toEqual({ pdf, locate: [countPairs.question] })
    expect(attachVisuals.mock.calls.at(-1)[0]).toEqual([{ ...countPairs, visuals: [box] }, plain])
    expect(cards[0].visuals).toEqual([box])
    expect(onStatus).toHaveBeenCalledWith('Finding pictures for your questions…')
  })

  it('still searches the PDF when Gemini was too busy for it and the questions came from its text', async () => {
    extractFromFile.mockResolvedValueOnce({ kind: 'text', text: 'notes', pdf })
    openPageSource.mockResolvedValueOnce({ pageCount: 5 })
    attachVisuals.mockImplementationOnce(async (cards) => cards)
    supabase.functions.invoke
      .mockResolvedValueOnce({ data: null, error: new Error('busy') })
      .mockResolvedValueOnce(reply([countPairs]))
      .mockResolvedValueOnce({ data: { visuals: [[box]] }, error: null })

    const { cards } = await generateCardsFromFile({}, 1, undefined, { userId: 'user-1' })

    const bodies = supabase.functions.invoke.mock.calls.map(([, { body }]) => body)
    expect(bodies[1]).toEqual({ text: 'notes', count: 1, avoid: [] })
    expect(bodies[2]).toEqual({ pdf, locate: [countPairs.question] })
    expect(cards[0].visuals).toEqual([box])
  })

  it('keeps the questions as they are when the search fails', async () => {
    extractFromFile.mockResolvedValueOnce({ kind: 'text', text: 'notes', pdf })
    supabase.functions.invoke
      .mockResolvedValueOnce(reply([countPairs]))
      .mockResolvedValueOnce({ data: null, error: new Error('busy') })

    const { cards } = await generateCardsFromFile({}, 1, undefined, { userId: 'user-1' })

    expect(cards).toEqual([countPairs])
  })

  it('does not search typed notes or for signed-out users', async () => {
    supabase.functions.invoke.mockResolvedValueOnce(reply([countPairs]))
    await generateCardsFromFile({}, 1, undefined, { userId: 'user-1' })
    extractFromFile.mockResolvedValueOnce({ kind: 'text', text: 'notes', pdf })
    supabase.functions.invoke.mockResolvedValueOnce(reply([countPairs]))
    await generateCardsFromFile({}, 1)

    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2)
    expect(supabase.functions.invoke.mock.calls.every(([, { body }]) => !body.locate)).toBe(true)
  })
})
