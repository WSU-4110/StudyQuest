import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const addStudySet = vi.fn()
const navigate = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigate,
}))
vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null }),
}))
vi.mock('../StudySetContext.jsx', () => ({
  useStudySets: () => ({
    addStudySet,
    updateStudySet: vi.fn(),
    getStudySet: () => null,
    isOwnStudySet: () => false,
    isPersisted: false,
    loading: false,
    error: '',
  }),
}))
// It loads the PDF reader, which the editor tests don't need.
vi.mock('../GenerateFromFile.jsx', () => ({ default: () => null }))

import CreateStudySetPage from '../CreateStudySetPage.jsx'

function renderEditor() {
  return render(
    <MemoryRouter>
      <CreateStudySetPage />
    </MemoryRouter>,
  )
}

const titleBox = () => screen.getByLabelText('Title')
const questions = () => screen.getAllByLabelText('Question')
const answers = () => screen.getAllByLabelText('Answer')
const type = (field, value) => fireEvent.change(field, { target: { value } })
const pressEnter = (field, options = {}) => fireEvent.keyDown(field, { key: 'Enter', ...options })
const createButton = () => screen.getByRole('button', { name: 'Create' })

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Study set editor', () => {
  it('moves to the next field on Enter instead of saving', () => {
    renderEditor()

    pressEnter(titleBox())
    expect(screen.getByLabelText('Subject (optional)')).toHaveFocus()

    pressEnter(screen.getByLabelText('Tags (optional)'))
    expect(questions()[0]).toHaveFocus()

    pressEnter(questions()[0])
    expect(answers()[0]).toHaveFocus()

    expect(addStudySet).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('adds a card and jumps to it on Enter in the last field', () => {
    renderEditor()

    pressEnter(answers()[2])

    expect(questions()).toHaveLength(4)
    expect(questions()[3]).toHaveFocus()
  })

  it('saves from anywhere with Ctrl+Enter', () => {
    renderEditor()
    type(titleBox(), 'Cells')
    type(questions()[0], 'Powerhouse of the cell?')
    type(answers()[0], 'Mitochondria')

    pressEnter(titleBox(), { ctrlKey: true })

    expect(addStudySet).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Cells',
        cards: [
          { type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' },
        ],
      }),
    )
    expect(navigate).toHaveBeenCalledWith('/studysets')
  })

  it('focuses the title when it is missing', () => {
    renderEditor()

    fireEvent.click(createButton())

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a study set title.')
    expect(titleBox()).toHaveFocus()
  })

  it('points out half-finished cards instead of dropping them', () => {
    renderEditor()
    type(titleBox(), 'Cells')
    type(questions()[0], 'Powerhouse of the cell?')
    type(answers()[0], 'Mitochondria')
    type(questions()[1], 'What does DNA stand for?')

    fireEvent.click(createButton())

    expect(addStudySet).not.toHaveBeenCalled()
    expect(screen.getByText(/Finish or remove these cards first/)).toHaveTextContent(
      'Card 2: add an answer.',
    )
    expect(screen.getByText('This card needs you to add an answer.')).toBeInTheDocument()
    expect(questions()[1]).toHaveFocus()

    type(answers()[1], 'Deoxyribonucleic acid')
    expect(screen.queryByText(/This card needs you to/)).not.toBeInTheDocument()

    fireEvent.click(createButton())
    expect(addStudySet).toHaveBeenCalledTimes(1)
    expect(addStudySet.mock.calls[0][0].cards).toHaveLength(2)
  })

  it('reorders cards with the arrow buttons and keeps focus on the arrow', () => {
    renderEditor()
    type(questions()[0], 'First')
    type(questions()[1], 'Second')
    type(questions()[2], 'Third')

    expect(screen.getByRole('button', { name: 'Move card 1 up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move card 3 down' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Move card 1 down' }))
    expect(questions().map((field) => field.value)).toEqual(['Second', 'First', 'Third'])
    expect(screen.getByRole('button', { name: 'Move card 2 down' })).toHaveFocus()

    // At the bottom the down arrow is disabled, so focus moves to the up arrow.
    fireEvent.click(screen.getByRole('button', { name: 'Move card 2 down' }))
    expect(questions().map((field) => field.value)).toEqual(['Second', 'Third', 'First'])
    expect(screen.getByRole('button', { name: 'Move card 3 up' })).toHaveFocus()
  })

  it('has one math button per card, typing into that card\'s question until another box is clicked', () => {
    renderEditor()

    expect(screen.getAllByRole('button', { name: /^Math symbols for card/ })).toHaveLength(3)

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols for card 2' }))
    fireEvent.click(screen.getByRole('button', { name: '²' }))
    expect(questions()[1]).toHaveValue('²')

    act(() => answers()[1].focus())
    fireEvent.click(screen.getByRole('button', { name: '³' }))
    expect(answers()[1]).toHaveValue('³')

    expect(questions()[0]).toHaveValue('')
    expect(answers()[0]).toHaveValue('')
  })

  it('shows one group of symbols at a time', () => {
    renderEditor()

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols for card 1' }))
    expect(screen.getByRole('button', { name: '²' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'θ' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Greek' }))
    expect(screen.getByRole('button', { name: 'θ' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '²' })).not.toBeInTheDocument()
  })

  it('shows how many cards are ready and warns before leaving with unsaved changes', () => {
    renderEditor()

    expect(screen.getByText(/0 of 3 cards ready/)).toBeInTheDocument()
    expect(screen.queryByText(/Unsaved changes/)).not.toBeInTheDocument()

    const untouched = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(untouched)
    expect(untouched.defaultPrevented).toBe(false)

    type(questions()[0], 'Powerhouse of the cell?')
    type(answers()[0], 'Mitochondria')

    expect(screen.getByText(/1 of 3 cards ready · Unsaved changes/)).toBeInTheDocument()
    const leaving = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leaving)
    expect(leaving.defaultPrevented).toBe(true)
  })
})
