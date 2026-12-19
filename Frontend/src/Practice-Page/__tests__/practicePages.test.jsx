import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

let studySet = null

vi.mock('../../Study-Set-Page/StudySetContext.jsx', () => ({
  useStudySet: () => ({ studySet, loading: false }),
}))

import FlashcardsPage from '../FlashcardsPage.jsx'
import FreePracticePage from '../FreePracticePage.jsx'
import { AUTO_NEXT_DELAY } from '../autoNext.js'

function renderAt(path, element) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/studysets/:id/:mode" element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

const visibleFace = () =>
  document.querySelector('.flashcard-face:not([aria-hidden="true"])')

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

afterEach(cleanup)

describe('Flashcards page', () => {
  it('shows the question, flips to the answer and back', () => {
    renderAt('/studysets/s1/flashcards', <FlashcardsPage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Flashcards' })).toBeInTheDocument()
    expect(screen.getByText('Cells')).toBeInTheDocument()
    expect(visibleFace()).toHaveTextContent('Powerhouse of the cell?')

    const card = screen.getByRole('button', { name: /Powerhouse of the cell/ })
    fireEvent.click(card)
    expect(visibleFace()).toHaveTextContent('Mitochondria')

    fireEvent.keyDown(window, { key: ' ' })
    expect(visibleFace()).toHaveTextContent('Powerhouse of the cell?')
  })

  it('moves with the buttons and arrow keys', () => {
    renderAt('/studysets/s1/flashcards', <FlashcardsPage />)

    expect(screen.getByRole('button', { name: /Back/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(visibleFace()).toHaveTextContent('Plant cells have walls.')
    expect(screen.getByText(/of 2/).textContent).toMatch(/Card 2 of 2/)

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(visibleFace()).toHaveTextContent('Powerhouse of the cell?')
  })

  it('sorts cards and offers to review the ones still being learned', () => {
    renderAt('/studysets/s1/flashcards', <FlashcardsPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    fireEvent.click(screen.getByRole('button', { name: 'Still learning' }))

    expect(screen.getByRole('heading', { name: 'You went through all 2 cards' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Review 1 still learning' }))

    expect(visibleFace()).toHaveTextContent('Plant cells have walls.')
    expect(screen.getByText(/of 1/).textContent).toMatch(/Card 1 of 1 · still learning/)
  })

  it('says so when the set has nothing to practice', () => {
    studySet = { ...studySet, cards: [{ type: 'short_answer', question: 'Empty?', answer: '' }] }
    renderAt('/studysets/s1/flashcards', <FlashcardsPage />)

    expect(screen.getByText(/no cards to practice yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Got it' })).not.toBeInTheDocument()
  })
})

describe('Free practice page', () => {
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  beforeEach(() => {
    studySet = {
      ...studySet,
      cards: [{ type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' }],
    }
  })

  function answer(text) {
    fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
      target: { value: text },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  }

  it('checks a right answer right away and has no timer', () => {
    renderAt('/studysets/s1/practice', <FreePracticePage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Free Practice' })).toBeInTheDocument()

    answer('mitochondria')
    expect(screen.getByText('Correct!')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'See how you did' }))
    expect(screen.getByRole('heading', { name: 'Practice complete' })).toBeInTheDocument()
    expect(screen.getByText('You got all 1 right. Nice work!')).toBeInTheDocument()
  })

  it('shows the answer to a miss, lists it at the end and can retry it', () => {
    renderAt('/studysets/s1/practice', <FreePracticePage />)

    answer('ribosome')
    expect(screen.getByText('Not quite.')).toBeInTheDocument()
    expect(screen.getByText('Mitochondria')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'See how you did' }))
    expect(screen.getByRole('heading', { name: 'To review' })).toBeInTheDocument()
    expect(screen.getByText(/You said:/)).toHaveTextContent('You said: ribosome')

    fireEvent.click(screen.getByRole('button', { name: 'Practice the 1 you missed' }))
    expect(screen.getByRole('textbox', { name: 'Your answer' })).toHaveValue('')
  })

  it('lets the player count a reworded answer as right', () => {
    renderAt('/studysets/s1/practice', <FreePracticePage />)

    answer('the mitochondrion')
    fireEvent.click(screen.getByRole('button', { name: 'I was right' }))

    expect(screen.getByText('Counted as right.')).toBeInTheDocument()
    expect(screen.getByText(/Answer key:/)).toHaveTextContent('Answer key: Mitochondria')
    expect(screen.queryByRole('button', { name: 'I was right' })).not.toBeInTheDocument()
  })

  it('shows the answer when the player does not know it', () => {
    renderAt('/studysets/s1/practice', <FreePracticePage />)

    fireEvent.click(screen.getByRole('button', { name: 'I don’t know' }))
    expect(screen.getByText('Here’s the answer.')).toBeInTheDocument()
    expect(screen.getByText('Mitochondria')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'See how you did' }))
    expect(screen.getByText('You skipped this one.')).toBeInTheDocument()
  })

  it('practices only the cards a battle report picked, until asked for every card', () => {
    studySet = {
      ...studySet,
      cards: [
        { type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' },
        { type: 'short_answer', question: 'Where are proteins made?', answer: 'Ribosome' },
        { type: 'short_answer', question: 'What holds the DNA?', answer: 'Nucleus' },
      ],
    }
    render(
      <MemoryRouter initialEntries={[{ pathname: '/studysets/s1/practice', state: { only: [1] } }]}>
        <Routes>
          <Route path="/studysets/:id/:mode" element={<FreePracticePage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText(/Just the 1 card you picked/)).toBeInTheDocument()
    expect(screen.getByText('Where are proteins made?')).toBeInTheDocument()
    answer('ribosome')
    fireEvent.click(screen.getByRole('button', { name: 'See how you did' }))
    expect(screen.getByText('You got all 1 right. Nice work!')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Use every card' }))
    expect(screen.queryByText(/you picked/)).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Your answer' })).toHaveValue('')
  })

  it('moves on by itself after an answer unless auto-next is off', () => {
    vi.useFakeTimers()
    renderAt('/studysets/s1/practice', <FreePracticePage />)

    answer('mitochondria')
    act(() => vi.advanceTimersByTime(AUTO_NEXT_DELAY.right - 1))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByRole('heading', { name: 'Practice complete' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Go again' }))
    fireEvent.click(screen.getByRole('button', { name: 'Auto-next' }))
    answer('ribosome')
    act(() => vi.advanceTimersByTime(AUTO_NEXT_DELAY.wrong * 2))
    expect(screen.getByText('Not quite.')).toBeInTheDocument()
  })
})
