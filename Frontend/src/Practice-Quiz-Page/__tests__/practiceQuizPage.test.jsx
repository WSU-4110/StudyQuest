import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

let studySet = null

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null }),
}))
vi.mock('../../Study-Set-Page/StudySetContext.jsx', () => ({
  useStudySet: () => ({ studySet, loading: false }),
}))

import PracticeQuizPage from '../PracticeQuizPage.jsx'

const cards = [
  { type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' },
  { type: 'true_false', question: 'Plant cells have walls.', answer: true },
]

function renderQuiz() {
  studySet = { id: 's1', title: 'Cells', cards }
  return render(
    <MemoryRouter>
      <PracticeQuizPage />
    </MemoryRouter>,
  )
}

const nav = () => screen.getByRole('navigation', { name: 'Questions' })
const item = (text) => screen.getByText(text).closest('li')

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

describe('Practice quiz', () => {
  it('tracks answered questions in the navigator and progress bar', () => {
    renderQuiz()

    expect(within(nav()).getAllByRole('button', { name: /not answered/ })).toHaveLength(2)
    expect(screen.getByText(/of 2 answered/)).toHaveTextContent('0 of 2 answered')

    fireEvent.click(within(item('Plant cells have walls.')).getByLabelText('True'))

    expect(within(nav()).getAllByRole('button', { name: /, answered/ })).toHaveLength(1)
    expect(screen.getByText(/of 2 answered/)).toHaveTextContent('1 of 2 answered')
  })

  it('flags a question and clears an answer', () => {
    renderQuiz()
    const question = item('Plant cells have walls.')

    const flag = within(question).getByRole('button', { name: /^Flag question/ })
    fireEvent.click(flag)
    expect(flag).toHaveAttribute('aria-pressed', 'true')
    expect(within(nav()).getByRole('button', { name: /flagged/ })).toBeInTheDocument()
    expect(screen.getByText(/1 flagged/)).toBeInTheDocument()

    fireEvent.click(within(question).getByLabelText('False'))
    fireEvent.click(within(question).getByRole('button', { name: /^Clear answer/ }))
    expect(within(question).getByLabelText('False')).not.toBeChecked()
  })

  it('moves to the next question on Enter instead of submitting', () => {
    renderQuiz()
    const box = screen.getByRole('textbox', { name: 'Your answer' })
    fireEvent.change(box, { target: { value: 'mitochondria' } })
    fireEvent.keyDown(box, { key: 'Enter' })

    expect(screen.queryByText('Quiz results')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit quiz' })).toBeInTheDocument()
  })

  it('asks before submitting with questions left, then shows results', async () => {
    renderQuiz()
    fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
      target: { value: 'mitochondria' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Submit quiz' }))
    expect(screen.getByRole('alert')).toHaveTextContent('1 question is not answered yet')

    fireEvent.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(await screen.findByRole('heading', { name: 'Quiz results' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('1 / 2')
  })

  it('filters the results and retakes only the missed questions', async () => {
    renderQuiz()
    fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
      target: { value: 'mitochondria' },
    })
    fireEvent.click(within(item('Plant cells have walls.')).getByLabelText('False'))
    fireEvent.click(screen.getByRole('button', { name: 'Submit quiz' }))
    await screen.findByRole('heading', { name: 'Quiz results' })

    fireEvent.click(screen.getByRole('button', { name: /^Missed/ }))
    const review = document.querySelector('.quiz-review')
    expect(within(review).getAllByRole('listitem')).toHaveLength(1)
    expect(within(review).getByText('Plant cells have walls.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Retake 1 missed' }))
    expect(screen.getByRole('heading', { name: 'Practice Quiz' })).toBeInTheDocument()
    expect(screen.getByText('Plant cells have walls.')).toBeInTheDocument()
    expect(screen.queryByText('Powerhouse of the cell?')).not.toBeInTheDocument()
  })

  it('picks up saved answers after a refresh and can start over', () => {
    const first = renderQuiz()
    fireEvent.click(within(item('Plant cells have walls.')).getByLabelText('True'))
    first.unmount()

    renderQuiz()
    expect(screen.getByText('Picked up where you left off.')).toBeInTheDocument()
    expect(within(item('Plant cells have walls.')).getByLabelText('True')).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(screen.queryByText('Picked up where you left off.')).not.toBeInTheDocument()
    expect(within(item('Plant cells have walls.')).getByLabelText('True')).not.toBeChecked()
  })
})
