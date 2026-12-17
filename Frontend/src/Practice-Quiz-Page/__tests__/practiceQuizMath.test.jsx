import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

let studySet = null

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null }),
}))
vi.mock('../../Study-Set-Page/StudySetContext.jsx', () => ({
  useStudySet: () => ({ studySet, loading: false }),
}))

import PracticeQuizPage from '../PracticeQuizPage.jsx'

function renderQuiz(cards) {
  studySet = { id: 's1', title: 'Sorting', cards }
  render(
    <MemoryRouter>
      <PracticeQuizPage />
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe('Practice quiz math button', () => {
  it('gives each typed answer its own math button', () => {
    renderQuiz([
      { type: 'short_answer', question: 'Best case of selection sort?', answer: 'Θ(n²)' },
      { type: 'short_answer', question: 'Worst case of merge sort?', answer: 'Θ(n log n)' },
      { type: 'true_false', question: 'Bubble sort is stable.', answer: true },
    ])

    const buttons = screen.getAllByRole('button', { name: 'Math symbols' })
    expect(buttons).toHaveLength(2)

    const boxes = screen.getAllByRole('textbox', { name: 'Your answer' })
    fireEvent.click(buttons[1])
    fireEvent.click(screen.getByRole('button', { name: 'Greek' }))
    fireEvent.click(screen.getByRole('button', { name: 'Θ' }))

    expect(boxes[1]).toHaveValue('Θ')
    expect(boxes[0]).toHaveValue('')
  })

  it('leaves the math button out when nothing is typed', () => {
    renderQuiz([
      { type: 'true_false', question: 'Bubble sort is stable.', answer: true },
      {
        type: 'multiple_choice',
        question: 'Which is in place?',
        options: ['Merge sort', 'Heap sort'],
        correctIndexes: [1],
      },
    ])

    expect(screen.queryByRole('button', { name: 'Math symbols' })).not.toBeInTheDocument()
  })
})
