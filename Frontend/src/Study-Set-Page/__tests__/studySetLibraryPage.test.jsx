import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const removeStudySet = vi.fn()
let studySets = []

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null }),
}))
vi.mock('../StudySetContext.jsx', () => ({
  useStudySets: () => ({
    studySets,
    removeStudySet,
    loading: false,
    error: '',
    isPersisted: false,
  }),
}))

import StudySetLibraryPage from '../StudySetLibraryPage.jsx'

const DAY = 24 * 3600 * 1000
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString()
const card = (question) => ({ type: 'short_answer', question, answer: 'a' })

function renderLibrary() {
  return render(
    <MemoryRouter>
      <StudySetLibraryPage />
    </MemoryRouter>,
  )
}

const shownTitles = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
const searchBox = () => screen.getByRole('textbox', { name: 'Search study sets' })

beforeEach(() => {
  localStorage.clear()
  studySets = [
    {
      id: 'a',
      title: 'Biology basics',
      subject: 'Biology',
      tags: ['cells', 'exam 2'],
      cards: [card('q1'), card('q2')],
      createdAt: daysAgo(10),
      updatedAt: daysAgo(2),
    },
    {
      id: 'b',
      title: 'Algebra',
      subject: 'Math',
      tags: [],
      cards: [card('q')],
      createdAt: daysAgo(5),
      updatedAt: daysAgo(5),
    },
    {
      id: 'c',
      title: 'Chemistry draft',
      subject: '',
      tags: ['exam 2'],
      cards: [],
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
    },
  ]
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('Study set library', () => {
  it('lists the most recently edited set first, with when it was edited and its tags', () => {
    renderLibrary()

    expect(shownTitles()).toEqual(['Chemistry draft', 'Biology basics', 'Algebra'])
    expect(screen.getByText('0 cards · Edited yesterday')).toBeInTheDocument()
    expect(screen.getByText('2 cards · Biology · Edited 2 days ago')).toBeInTheDocument()
    expect(screen.getAllByRole('list', { name: 'Tags' })).toHaveLength(2)
    expect(screen.getByText('3 sets')).toBeInTheDocument()
  })

  it('leaves the quiz to the study set page and keeps only edit and delete on each card', () => {
    renderLibrary()

    expect(screen.queryByRole('link', { name: /Practice quiz/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit Biology basics' })).toHaveAttribute(
      'href',
      '/studysets/a/edit',
    )
    expect(screen.getByRole('button', { name: 'Delete Biology basics' })).toBeInTheDocument()
  })

  it('filters as you type, across title, subject and tags', () => {
    renderLibrary()

    fireEvent.change(searchBox(), { target: { value: 'exam' } })
    expect(shownTitles()).toEqual(['Chemistry draft', 'Biology basics'])
    expect(screen.getByText('2 of 3 sets match')).toBeInTheDocument()

    fireEvent.change(searchBox(), { target: { value: 'math' } })
    expect(shownTitles()).toEqual(['Algebra'])

    fireEvent.change(searchBox(), { target: { value: 'biology cells' } })
    expect(shownTitles()).toEqual(['Biology basics'])
  })

  it('clears the search with Escape or the Clear button', () => {
    renderLibrary()

    fireEvent.change(searchBox(), { target: { value: 'alg' } })
    fireEvent.keyDown(searchBox(), { key: 'Escape' })
    expect(searchBox()).toHaveValue('')

    fireEvent.change(searchBox(), { target: { value: 'alg' } })
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(searchBox()).toHaveValue('')
    expect(searchBox()).toHaveFocus()
    expect(shownTitles()).toHaveLength(3)
  })

  it('says when nothing matches and can show every set again', () => {
    renderLibrary()

    fireEvent.change(searchBox(), { target: { value: 'zzz' } })
    expect(screen.getByText('No study sets match “zzz”.')).toBeInTheDocument()
    expect(screen.getByText('0 of 3 sets match')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show all sets' }))
    expect(shownTitles()).toHaveLength(3)
  })

  it('sorts by title and remembers the choice', () => {
    const { unmount } = renderLibrary()

    fireEvent.change(screen.getByLabelText('Sort'), { target: { value: 'title' } })
    expect(shownTitles()).toEqual(['Algebra', 'Biology basics', 'Chemistry draft'])
    expect(localStorage.getItem('studyquest.librarySort')).toBe('title')

    unmount()
    renderLibrary()
    expect(screen.getByLabelText('Sort')).toHaveValue('title')
    expect(shownTitles()).toEqual(['Algebra', 'Biology basics', 'Chemistry draft'])
  })

  it('ignores a saved sort it does not know', () => {
    localStorage.setItem('studyquest.librarySort', 'nonsense')
    renderLibrary()

    expect(screen.getByLabelText('Sort')).toHaveValue('recent')
  })

  it('jumps to the search box when you press /, unless you are typing somewhere', () => {
    renderLibrary()

    fireEvent.keyDown(window, { key: '/' })
    expect(searchBox()).toHaveFocus()

    const sort = screen.getByLabelText('Sort')
    sort.focus()
    fireEvent.keyDown(sort, { key: '/' })
    expect(sort).toHaveFocus()
  })

  it('asks before deleting a set', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderLibrary()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Algebra' }))

    expect(confirm).toHaveBeenCalledWith('Delete "Algebra"?')
    expect(removeStudySet).toHaveBeenCalledWith('b')
  })
})
