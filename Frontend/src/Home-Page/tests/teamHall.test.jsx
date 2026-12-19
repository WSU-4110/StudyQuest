import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({ supabase: null }))
vi.mock('../../services/rewards.js', () => ({ getPlayerRewards: vi.fn() }))
vi.mock('../../lib/userProfile.js', () => ({ ensureUserProfile: vi.fn() }))

import HomePage from '../HomePage.jsx'
import TeamHall from '../team-hall/TeamHall.jsx'
import { TEAM } from '../team-hall/team.js'

afterEach(cleanup)

function heroesIn(container) {
  return [...within(container).getAllByRole('list')[0].children]
}

function renderHall(props) {
  return render(
    <MemoryRouter>
      <TeamHall {...props} />
    </MemoryRouter>,
  )
}

describe('Team hall', () => {
  it('puts every team member in the hall with their name and role', () => {
    renderHall()

    const heroes = heroesIn(screen.getByRole('region', { name: 'Meet the Party' }))

    expect(heroes).toHaveLength(TEAM.length)
    TEAM.forEach((member, index) => {
      expect(within(heroes[index]).getByRole('heading', { name: member.name })).toBeInTheDocument()
      expect(within(heroes[index]).getByText(member.role)).toBeInTheDocument()
    })
  })

  it("links each member's avatar to their profile", () => {
    renderHall()

    TEAM.forEach((member) => {
      expect(screen.getByRole('link', { name: `View ${member.name}'s profile` })).toHaveAttribute(
        'href',
        `/u/${member.username}`,
      )
    })
  })

  it('leaves the avatar unlinked without a username', () => {
    renderHall({ team: [{ id: 'guest', name: 'Guest', role: 'Helper' }] })

    expect(screen.queryByRole('link', { name: "View Guest's profile" })).toBeNull()
  })

  it('lists what each member worked on', () => {
    const heroes = heroesIn(renderHall().container)

    TEAM.forEach((member, index) => {
      const work = within(heroes[index]).getByRole('list', { name: `${member.name} Worked on` })
      expect(within(work).getAllByRole('listitem').map((item) => item.textContent)).toEqual(
        member.workedOn,
      )
    })
  })

  it('leaves the list out for a member with nothing listed', () => {
    renderHall({ team: [{ id: 'ben', name: 'Ben', role: 'Code' }] })

    expect(screen.queryByText('Worked on')).not.toBeInTheDocument()
  })

  it("draws each member's saved avatar with what they wear", () => {
    const team = [
      {
        id: 'ana',
        name: 'Ana',
        role: 'Art',
        avatar: { body: 'female', hair: 'bob' },
        equipped: { hat: 'head/crown' },
      },
      { id: 'ben', name: 'Ben', role: 'Code' },
    ]
    renderHall({ team })

    const [ana, ben] = screen.getAllByRole('listitem')
    expect(ana.querySelector('svg.avatar')).not.toBeNull()
    expect(ana.querySelector('[data-layer="hat"]')).not.toBeNull()
    expect(ben.querySelector('svg.avatar')).not.toBeNull()
    expect(ben.querySelector('[data-layer="hat"]')).toBeNull()
  })

  it('comes after What is StudyQuest on the home page', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const book = screen.getByRole('region', { name: 'What is StudyQuest?' })
    const hall = screen.getByRole('region', { name: 'Meet the Party' })
    expect(book.compareDocumentPosition(hall) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
