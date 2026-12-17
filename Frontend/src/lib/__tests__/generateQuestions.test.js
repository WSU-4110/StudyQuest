import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../supabaseClient.js', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}))
vi.mock('../extractFile.js', () => ({
  extractFromFile: vi.fn(async () => ({ kind: 'text', text: 'notes' })),
}))

import { supabase } from '../supabaseClient.js'
import {
  BATCH_SIZE,
  MAX_COUNT,
  generateCardsFromFile,
  parseCount,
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
