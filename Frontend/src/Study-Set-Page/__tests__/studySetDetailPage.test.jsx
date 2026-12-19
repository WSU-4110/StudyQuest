import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

let studySet = null

vi.mock('../StudySetContext.jsx', () => ({
  useStudySets: () => ({ isOwnStudySet: () => true }),
  useStudySet: () => ({ studySet, loading: false }),
}))

import StudySetDetailPage from '../StudySetDetailPage.jsx'

function renderDetail() {
  return render(
    <MemoryRouter>
      <StudySetDetailPage />
    </MemoryRouter>,
  )
}

const cardList = () => document.querySelector('.detail-card-list')
const shownNumbers = () =>
  [...cardList().querySelectorAll('.card-number')].map((number) => number.textContent)
const searchBox = () => screen.getByRole('textbox', { name: 'Search cards' })

beforeEach(() => {
  studySet = {
    id: 's1',
    title: 'Cells',
    subject: 'Biology',
    visibility: 'public',
    tags: ['cells', 'exam 2'],
    cards: [
      { type: 'short_answer', question: 'Powerhouse of the cell?', answer: 'Mitochondria' },
      {
        type: 'multiple_choice',
        question: 'Which has a nucleus?',
        options: ['Bacteria', 'Animal cell'],
        correctIndexes: [1],
      },
      { type: 'true_false', question: 'Plant cells have walls.', answer: true },
      { type: 'short_answer', question: 'What does DNA stand for?', answer: 'Deoxyribonucleic acid' },
    ],
  }
})

afterEach(cleanup)

describe('Study set detail page', () => {
  it('sums up the set above the cards', () => {
    renderDetail()

    expect(screen.getByText('4 cards · Biology · Public')).toBeInTheDocument()
    expect(
      screen.getByText('2 short answer · 1 multiple choice · 1 true / false'),
    ).toBeInTheDocument()
    const tags = screen.getByRole('list', { name: 'Tags' })
    expect(within(tags).getAllByRole('listitem').map((tag) => tag.textContent)).toEqual([
      'cells',
      'exam 2',
    ])
  })

  it('searches questions, answers and options, keeping the card numbers', () => {
    renderDetail()

    fireEvent.change(searchBox(), { target: { value: 'animal' } })
    expect(shownNumbers()).toEqual(['2'])
    expect(screen.getByText('1 of 4 cards match')).toBeInTheDocument()

    fireEvent.change(searchBox(), { target: { value: 'mitochondria' } })
    expect(shownNumbers()).toEqual(['1'])

    fireEvent.change(searchBox(), { target: { value: 'nucle' } })
    expect(shownNumbers()).toEqual(['2', '4'])

    fireEvent.keyDown(searchBox(), { key: 'Escape' })
    expect(shownNumbers()).toEqual(['1', '2', '3', '4'])
  })

  it('says when no cards match and can clear the search', () => {
    renderDetail()

    fireEvent.change(searchBox(), { target: { value: 'zzz' } })
    expect(screen.getByText(/No cards match “zzz”/)).toBeInTheDocument()
    expect(shownNumbers()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(shownNumbers()).toHaveLength(4)
  })

  it('hides answers to test yourself and reveals them one card at a time', () => {
    renderDetail()

    const toggle = screen.getByRole('button', { name: 'Hide answers' })
    fireEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toHaveTextContent('Show answers')
    expect(screen.queryByText('Mitochondria')).not.toBeInTheDocument()
    expect(screen.queryByText('Animal cell')).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Show answer for card/ })).toHaveLength(4)

    fireEvent.click(screen.getByRole('button', { name: 'Show answer for card 1' }))
    expect(screen.getByText('Mitochondria')).toBeInTheDocument()
    expect(screen.queryByText('Deoxyribonucleic acid')).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Show answer for card/ })).toHaveLength(3)

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Deoxyribonucleic acid')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Show answer for card/ })).toHaveLength(0)
  })

  it('lists the practice modes above the games', () => {
    renderDetail()

    const practice = screen.getByRole('region', { name: 'Practice' })
    const links = within(practice).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/studysets/s1/quiz',
      '/studysets/s1/flashcards',
      '/studysets/s1/mastery',
      '/studysets/s1/practice',
    ])
    expect(links.map((link) => link.textContent)).toEqual([
      'Practice Quiz',
      'Flashcards',
      'Mastery',
      'Free Practice',
    ])

    const games = screen.getByRole('heading', { name: 'Games' })
    expect(
      practice.compareDocumentPosition(games) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('greys out practice when no card can be practiced', () => {
    studySet = { ...studySet, cards: [{ type: 'short_answer', question: 'Blank?', answer: '' }] }
    renderDetail()

    const practice = screen.getByRole('region', { name: 'Practice' })
    expect(within(practice).queryAllByRole('link')).toHaveLength(0)
    expect(within(practice).getByText('Flashcards')).toBeInTheDocument()
  })

  it('leaves out the card tools when the set has no cards', () => {
    studySet = { ...studySet, cards: [] }
    renderDetail()

    expect(screen.queryByRole('textbox', { name: 'Search cards' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hide answers' })).not.toBeInTheDocument()
    expect(screen.queryByText(/short answer/)).not.toBeInTheDocument()
  })
})
