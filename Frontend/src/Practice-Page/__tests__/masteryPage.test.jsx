import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

let studySet = null

vi.mock('../../Study-Set-Page/StudySetContext.jsx', () => ({
  useStudySet: () => ({ studySet, loading: false }),
}))

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } } }),
}))

vi.mock('../../Game-Page/gameEngine.js', async (importOriginal) => ({
  ...(await importOriginal()),
  shuffle: (items) => [...items],
}))

import MasteryPage from '../MasteryPage.jsx'
import { AUTO_NEXT_DELAY } from '../autoNext.js'
import { cardKey } from '../masteryMode.js'

const STORAGE_KEY = 'studyquest:mastery:u1:s1'

function renderMastery() {
  return render(
    <MemoryRouter initialEntries={['/studysets/s1/mastery']}>
      <Routes>
        <Route path="/studysets/:id/:mode" element={<MasteryPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function typeAnswer(text) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
    target: { value: text },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
}

const cont = () => screen.getByRole('button', { name: 'Continue' })
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
const wait = (ms) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  studySet = {
    id: 's1',
    title: 'Cells',
    cards: [
      { type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' },
      { type: 'true_false', question: 'Plant cells have walls.', answer: true },
    ],
  }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Mastery page', () => {
  it('runs rounds until every card is mastered', () => {
    renderMastery()

    expect(screen.getByRole('heading', { level: 1, name: 'Mastery' })).toBeInTheDocument()
    expect(screen.getByText('New card')).toBeInTheDocument()
    expect(screen.getByText('Type the answer')).toBeInTheDocument()

    typeAnswer('Ribosome')
    expect(screen.getByText('Not quite. You’ll see this one again.')).toBeInTheDocument()
    fireEvent.click(cont())

    expect(screen.getByText('True or false?')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: '1' })
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    fireEvent.click(cont())

    expect(screen.getByText('Missed earlier, try again')).toBeInTheDocument()
    typeAnswer('Mitochondria')
    expect(screen.getByText('Correct! Got it this time.')).toBeInTheDocument()
    fireEvent.click(cont())

    expect(screen.getByRole('heading', { name: 'Round 1 complete' })).toBeInTheDocument()
    expect(screen.getByText(/1 of 2 right on the first try/)).toBeInTheDocument()
    expect(Object.values(saved().progress)).toEqual([{ level: 1 }, { level: 1 }])

    fireEvent.click(screen.getByRole('button', { name: 'Next round' }))
    expect(screen.getByText('One more to master')).toBeInTheDocument()
    typeAnswer('Mitochondria')
    expect(screen.getByText('Correct! Card mastered. 3 in a row!')).toBeInTheDocument()
    fireEvent.click(cont())
    fireEvent.click(screen.getByRole('button', { name: 'True' }))
    fireEvent.click(cont())

    expect(screen.getByRole('heading', { name: 'Set mastered' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Take the practice quiz' })).toHaveAttribute(
      'href',
      '/studysets/s1/quiz',
    )
  })

  it('lets the player count a reworded answer as right', () => {
    renderMastery()

    typeAnswer('the mitochondrion organelle')
    fireEvent.click(screen.getByRole('button', { name: 'I was right' }))

    expect(screen.getByText('Counted as right.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'I was right' })).not.toBeInTheDocument()
  })

  it('reveals the answer when the player does not know it', () => {
    renderMastery()

    fireEvent.click(screen.getByRole('button', { name: 'I don’t know' }))
    expect(screen.getByText('Here’s the answer.')).toBeInTheDocument()
    expect(screen.getByText('Mitochondria')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'I was right' })).not.toBeInTheDocument()
  })

  it('offers choices for a new card when the set has enough answers', () => {
    studySet.cards = [
      { type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' },
      { type: 'short_answer', question: 'Makes proteins?', answer: 'Ribosome' },
      { type: 'short_answer', question: 'Holds DNA?', answer: 'Nucleus' },
    ]
    renderMastery()

    expect(screen.getByText('Choose the answer')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mitochondria' }))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
  })

  it('shows a card missed in an earlier round as missed', () => {
    studySet.cards = [studySet.cards[0]]
    renderMastery()

    typeAnswer('Ribosome')
    fireEvent.click(cont())
    fireEvent.click(screen.getByRole('button', { name: 'Next round' }))

    expect(screen.getByText('Missed last time')).toBeInTheDocument()
    expect(screen.queryByText('New card')).not.toBeInTheDocument()
  })

  it('asks long answers as choices', () => {
    studySet.cards = [
      { type: 'short_answer', question: 'Explain osmosis.', answer: 'Water moves across a membrane toward the side with more solute.' },
      { type: 'short_answer', question: 'Explain diffusion.', answer: 'Particles spread from where there are many to where there are few.' },
      { type: 'short_answer', question: 'Basic unit of life?', answer: 'Cell' },
    ]
    renderMastery()

    expect(screen.queryByText(/in your head/)).not.toBeInTheDocument()
    expect(screen.getByText('Choose the answer')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Water moves across a membrane/ }))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
  })

  it('asks to continue or restart after the player leaves', () => {
    const first = renderMastery()
    typeAnswer('Mitochondria')
    first.unmount()

    renderMastery()
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue where you left off' }))
    expect(screen.getByText('True or false?')).toBeInTheDocument()
    expect(screen.getByText(/Streak/)).toHaveTextContent('Streak 1')
    cleanup()

    renderMastery()
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }))
    expect(screen.getByText('New card')).toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('opens on the finished screen when every card is mastered', () => {
    const [first, second] = studySet.cards
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        progress: {
          [cardKey({ type: 'short_answer', prompt: first.question, answer: first.answer })]: { level: 2 },
          [cardKey({ type: 'true_false', prompt: second.question, answer: second.answer })]: { level: 2 },
        },
      }),
    )
    renderMastery()

    expect(screen.getByRole('heading', { name: 'Set mastered' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(screen.getByText('New card')).toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('asks before clearing progress mid-run', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderMastery()
    typeAnswer('Mitochondria')
    fireEvent.click(cont())

    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(confirm).toHaveBeenCalled()
    expect(Object.keys(saved().progress)).toHaveLength(1)

    confirm.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('moves on by itself, waiting longer after a miss', () => {
    vi.useFakeTimers()
    renderMastery()

    typeAnswer('Ribosome')
    wait(AUTO_NEXT_DELAY.right)
    expect(screen.getByText('Powerhouse of the cell?')).toBeInTheDocument()
    wait(AUTO_NEXT_DELAY.wrong - AUTO_NEXT_DELAY.right)
    expect(screen.getByText('Plant cells have walls.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'True' }))
    wait(AUTO_NEXT_DELAY.right)
    expect(screen.getByText('Powerhouse of the cell?')).toBeInTheDocument()
    expect(screen.getByText('Missed earlier, try again')).toBeInTheDocument()
  })

  it('can turn auto-next off', () => {
    vi.useFakeTimers()
    renderMastery()

    const toggle = screen.getByRole('button', { name: 'Auto-next' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(localStorage.getItem('studyquest:auto-next')).toBe('off')

    typeAnswer('Mitochondria')
    wait(AUTO_NEXT_DELAY.wrong * 2)
    expect(screen.getByText('Correct!')).toBeInTheDocument()
  })
})
