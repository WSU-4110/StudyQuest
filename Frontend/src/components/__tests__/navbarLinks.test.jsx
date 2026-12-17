import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

let session = null

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session, loading: false, signOut: vi.fn() }),
}))
vi.mock('../../services/rewards.js', () => ({
  getPlayerRewards: vi.fn().mockResolvedValue({ level: 1, xp: 0, currency: 0 }),
}))
vi.mock('../FriendNotifications.jsx', () => ({ default: () => null }))

import Navbar from '../Navbar.jsx'

function linkNames() {
  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>,
  )
  return screen.getAllByRole('link').map((link) => link.textContent)
}

afterEach(() => {
  cleanup()
  session = null
})

describe('Navbar links', () => {
  it('hides Library, Shop and Profile from signed-out visitors', () => {
    const names = linkNames()

    expect(names).toContain('Home')
    expect(names).not.toContain('Library')
    expect(names).not.toContain('Shop')
    expect(names).not.toContain('Profile')
  })

  it('shows Library, Shop and Profile once signed in', () => {
    session = { user: { id: 'user-1' } }
    const names = linkNames()

    expect(names).toEqual(expect.arrayContaining(['Home', 'Library', 'Shop', 'Profile']))
  })
})
