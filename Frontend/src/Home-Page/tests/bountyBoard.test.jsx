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
import BountyBoard from '../bounty-board/BountyBoard.jsx'

afterEach(cleanup)

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('BountyBoard', () => {
  it('says what StudyQuest is', () => {
    render(<BountyBoard />)

    const board = screen.getByRole('region', { name: 'What is StudyQuest?' })
    expect(within(board).getByText('Turn your notes into games.')).toBeInTheDocument()
  })

  it('pins one bounty for each part of the site, in order', () => {
    render(<BountyBoard />)

    const steps = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(steps.map((step) => within(step).getByRole('heading').textContent)).toEqual([
      'Make a set',
      'Play it',
      'Level up',
      'Team up',
    ])
    expect(steps.map((step) => within(step).getByRole('paragraph').textContent)).toEqual([
      'Write your own cards or upload your notes.',
      'Speed Round, Survival, Boss Battle and Match Up.',
      'Earn XP and coins, then spend coins on gear.',
      'Add friends and race them on the weekly XP board.',
    ])
  })

  it('keeps the bounty icons and decorations out of the accessibility tree', () => {
    render(<BountyBoard />)

    expect(screen.queryAllByRole('img')).toHaveLength(0)
  })

  it('sits between the welcome header and Meet the Party on the home page', () => {
    renderHome()

    const header = screen.getByRole('heading', { level: 1, name: 'Study Quest' })
    const board = screen.getByRole('region', { name: 'What is StudyQuest?' })
    const hall = screen.getByRole('region', { name: 'Meet the Party' })
    expect(header.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(board.compareDocumentPosition(hall) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('no longer shows the study set, progress or friends panels on the home page', () => {
    renderHome()

    for (const name of ['Recent Study Sets', 'Your Progress', 'Friends', 'Friends Weekly XP']) {
      expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument()
    }
  })
})
