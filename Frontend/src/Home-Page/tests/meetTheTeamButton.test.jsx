import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// Signed out, with no database: only the landing page's own buttons matter here.
vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: null, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({ supabase: null }))
vi.mock('../../services/rewards.js', () => ({ getPlayerRewards: vi.fn() }))
vi.mock('../../lib/userProfile.js', () => ({ ensureUserProfile: vi.fn() }))

import HomePage from '../HomePage.jsx'

const scrollIntoView = Element.prototype.scrollIntoView
let scrolled

beforeEach(() => {
  scrolled = []
  Element.prototype.scrollIntoView = function (options) {
    scrolled.push({ element: this, options })
  }
})

afterEach(() => {
  cleanup()
  Element.prototype.scrollIntoView = scrollIntoView
  vi.unstubAllGlobals()
})

function renderHome() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </MemoryRouter>,
  )
  return screen.getByRole('region', { name: 'Meet the Party' })
}

describe('Meet the Team button', () => {
  it('scrolls down to the Meet the Party section and moves focus there', () => {
    const hall = renderHome()

    fireEvent.click(screen.getByRole('button', { name: 'Meet the Team' }))

    expect(scrolled).toEqual([{ element: hall, options: { behavior: 'smooth', block: 'start' } }])
    expect(hall).toHaveFocus()
  })

  it('hides Begin a Study Set from signed-out visitors', () => {
    renderHome()

    expect(screen.getByRole('button', { name: 'Create Account' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Begin a Study Set' })).toBeNull()
  })

  it('jumps without animating when reduced motion is on', () => {
    vi.stubGlobal('matchMedia', (query) => ({ matches: query.includes('reduce'), media: query }))
    const hall = renderHome()

    fireEvent.click(screen.getByRole('button', { name: 'Meet the Team' }))

    expect(scrolled).toEqual([{ element: hall, options: { behavior: 'auto', block: 'start' } }])
  })
})
