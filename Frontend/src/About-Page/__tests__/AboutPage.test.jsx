import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AboutPage from '../AboutPage.jsx'
import { TEAM } from '../team.js'

function renderAbout(team) {
  return render(
    <MemoryRouter>
      <AboutPage team={team} />
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe('AboutPage', () => {
  it("shows each team member's name, role and contributions", () => {
    renderAbout(TEAM)

    for (const member of TEAM) {
      const card = screen.getByRole('article', { name: member.name })
      expect(within(card).getByText(member.role)).toBeInTheDocument()
      for (const item of member.workedOn) {
        expect(within(card).getByText(item)).toBeInTheDocument()
      }
    }
  })

  it('shows one card per team member', () => {
    renderAbout(TEAM)

    expect(screen.getAllByRole('article')).toHaveLength(TEAM.length)
  })

  it('shows a message instead of cards when the team list is empty', () => {
    renderAbout([])

    expect(screen.getByText(/team info is coming soon/i)).toBeInTheDocument()
    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  it('still shows a member who has no workedOn list', () => {
    renderAbout([{ id: 'new', name: 'New Member', role: 'Tester' }])

    const card = screen.getByRole('article', { name: 'New Member' })
    expect(within(card).getByText('Tester')).toBeInTheDocument()
  })

  it('shows two members who share a name as two separate cards', () => {
    renderAbout([
      { id: 'sam-a', name: 'Sam', role: 'Role A', workedOn: ['A'] },
      { id: 'sam-b', name: 'Sam', role: 'Role B', workedOn: ['B'] },
    ])

    expect(screen.getAllByRole('article', { name: 'Sam' })).toHaveLength(2)
  })

  it('shows a contribution listed twice both times', () => {
    renderAbout([{ id: 'x', name: 'X', role: 'Role', workedOn: ['Docs', 'Docs'] }])

    expect(screen.getAllByText('Docs')).toHaveLength(2)
  })

  it('gives every team member in team.js a unique id', () => {
    const ids = TEAM.map((member) => member.id)

    expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
