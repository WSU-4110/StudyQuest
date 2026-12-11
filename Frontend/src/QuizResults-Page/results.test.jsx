// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'

vi.mock('../lib/supabaseClient.js', () => ({
  supabase: {
    functions: { invoke: vi.fn() },
    from: vi.fn(),
  },
}))
vi.mock('../Auth-Page/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}))

import { supabase } from '../lib/supabaseClient.js'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import QuizResultsPage, { StudyTips, getTipsErrorMessage } from './results.jsx'

const makeMissed = (n) =>
  Array.from({ length: n }, (_, i) => ({ question: `Q${i + 1}`, answer: `A${i + 1}` }))

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('getTipsErrorMessage', () => {
  it('returns a timeout message when the fetch was aborted', async () => {
    const error = { name: 'FunctionsFetchError', context: { name: 'AbortError' } }
    const msg = await getTipsErrorMessage(error)
    expect(msg).toMatch(/timed out/i)
  })

  it('returns the browser/network cause message when present', async () => {
    const error = { name: 'FunctionsFetchError', context: { message: 'Failed to fetch' } }
    const msg = await getTipsErrorMessage(error)
    expect(msg).toContain('Failed to fetch')
  })

  it('combines error + details from a JSON Response body', async () => {
    const error = {
      context: new Response(
        JSON.stringify({ error: 'Tips request failed.', details: 'Model overloaded' }),
        { status: 500 },
      ),
    }
    const msg = await getTipsErrorMessage(error)
    expect(msg).toBe('Tips request failed. Model overloaded')
  })

  it('falls back to error.message when the Response body is not JSON', async () => {
    const error = {
      message: 'Edge Function returned a non-2xx status code',
      context: new Response('<html>oops</html>', { status: 502 }),
    }
    const msg = await getTipsErrorMessage(error)
    expect(msg).toBe('Edge Function returned a non-2xx status code')
  })

  it('returns a generic message when given nothing useful', async () => {
    expect(await getTipsErrorMessage(null)).toBe('Could not generate study tips.')
  })
})

describe('StudyTips.generateTips (success)', () => {
  it('invokes the study-tips function and renders the returned tips', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: { tips: ['Review chapter 2', 'Make flashcards'] },
      error: null,
    })

    render(<StudyTips attemptId="a1" missedQuestions={makeMissed(2)} />)
    fireEvent.click(screen.getByRole('button', { name: /generate tips/i }))

    expect(await screen.findByText('Review chapter 2')).toBeInTheDocument()
    expect(screen.getByText('Make flashcards')).toBeInTheDocument()
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      'study-tips',
      expect.objectContaining({ body: { missed: makeMissed(2) } }),
    )
    expect(screen.getByRole('button', { name: /regenerate tips/i })).toBeInTheDocument()
  })
})

describe('StudyTips.generateTips (response validation)', () => {
  it.each([
    ['too few tips', { tips: ['only one'] }],
    ['too many tips', { tips: ['a', 'b', 'c', 'd'] }],
    ['non-string tip', { tips: ['ok', 42] }],
    ['missing tips', {}],
  ])('shows an error for %s', async (_label, data) => {
    supabase.functions.invoke.mockResolvedValue({ data, error: null })

    render(<StudyTips attemptId="a2" missedQuestions={makeMissed(1)} />)
    fireEvent.click(screen.getByRole('button', { name: /generate tips/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /invalid response/i,
    )
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })
})

describe('StudyTips.generateTips (error handling)', () => {
  it('surfaces the Supabase function error and offers a retry', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: { name: 'FunctionsFetchError', context: { name: 'AbortError' } },
    })

    render(<StudyTips attemptId="a3" missedQuestions={makeMissed(1)} />)
    fireEvent.click(screen.getByRole('button', { name: /generate tips/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/timed out/i)
  })
})

describe('StudyTips question limiting', () => {
  it('sends only the first 10 missed questions and shows a note', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: { tips: ['Tip one', 'Tip two'] },
      error: null,
    })

    render(<StudyTips attemptId="a4" missedQuestions={makeMissed(12)} />)
    fireEvent.click(screen.getByRole('button', { name: /generate tips/i }))

    await screen.findByText('Tip one')
    const sentBody = supabase.functions.invoke.mock.calls[0][1].body
    expect(sentBody.missed).toHaveLength(10)
    expect(screen.getByText(/first 10 missed questions/i)).toBeInTheDocument()
  })

  it('shows an empty-state message and no button when nothing was missed', () => {
    render(<StudyTips attemptId="a5" missedQuestions={[]} />)
    expect(screen.getByText(/no missed-question details/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /generate tips/i })).toBeNull()
  })
})

describe('StudyTips elapsed-seconds timer', () => {
  it('counts up while loading and clears when finished', async () => {
    vi.useFakeTimers()
    let resolveInvoke
    supabase.functions.invoke.mockReturnValue(
      new Promise((resolve) => {
        resolveInvoke = resolve
      }),
    )

    render(<StudyTips attemptId="a6" missedQuestions={makeMissed(1)} />)
    fireEvent.click(screen.getByRole('button', { name: /generate tips/i }))

    expect(screen.getByRole('status')).toHaveTextContent('0s')

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByRole('status')).toHaveTextContent('3s')

    await act(async () => {
      resolveInvoke({ data: { tips: ['x', 'y'] }, error: null })
    })
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('QuizResultsPage.loadResults', () => {
  const mockQuery = (result) => {
    const limit = vi.fn().mockResolvedValue(result)
    supabase.from.mockReturnValue({
      select: () => ({ order: () => ({ limit }) }),
    })
    return limit
  }

  it('asks the user to sign in when there is no session', async () => {
    useAuth.mockReturnValue({ session: null, loading: false })
    render(<QuizResultsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/sign in/i)
    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('renders saved attempts with friendly mode label and score', async () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    const limit = mockQuery({
      data: [
        {
          attempt_id: 'r1',
          study_set_title: 'Biology 101',
          mode_id: 'practice-quiz',
          score: 80,
          correct: 8,
          total: 10,
          completed_at: '2026-11-20T15:00:00Z',
          missed_questions: makeMissed(2),
        },
      ],
      error: null,
    })

    render(<QuizResultsPage />)

    const row = (await screen.findByText('Biology 101')).closest('li')
    expect(row).toHaveTextContent('Practice quiz')
    expect(row).toHaveTextContent('8/10')
    expect(supabase.from).toHaveBeenCalledWith('game_attempts')
    expect(limit).toHaveBeenCalledWith(50)
  })

  it('shows an empty message when no attempts exist', async () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    mockQuery({ data: [], error: null })
    render(<QuizResultsPage />)
    expect(await screen.findByText(/no game results saved yet/i)).toBeInTheDocument()
  })

  it('shows the database error message when the query fails', async () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    mockQuery({ data: null, error: new Error('permission denied') })
    render(<QuizResultsPage />)
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('permission denied'),
    )
  })
})

import { cleanup as __cleanup } from '@testing-library/react'
afterEach(__cleanup)
