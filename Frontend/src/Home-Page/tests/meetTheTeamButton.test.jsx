import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// Signed out, with no database: only the landing page's own buttons matter here.
vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({ supabase: null }))
vi.mock('../../services/rewards.js', () => ({ getPlayerRewards: vi.fn() }))
vi.mock('../../lib/userProfile.js', () => ({ ensureUserProfile: vi.fn() }))
vi.mock('../HeroSection', () => ({ default: () => null }))

import HomePage from '../HomePage.jsx'

afterEach(cleanup)

describe('Meet the Team button', () => {
  it('opens the About page when clicked', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<p>About page</p>} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Meet the Team' }))

    expect(screen.getByText('About page')).toBeInTheDocument()
  })
})
