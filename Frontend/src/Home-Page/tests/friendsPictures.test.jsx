import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const rpc = vi.fn()
const getProfilePictures = vi.fn()

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: { user: { id: 'auth-1' } } }),
}))
vi.mock('../../Study-Set-Page/StudySetContext.jsx', () => ({
  useStudySets: () => ({ loading: false, isPersisted: true, error: null }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({
  supabase: { rpc: (...args) => rpc(...args) },
}))
vi.mock('../../services/profiles.js', () => ({
  getProfilePictures: (...args) => getProfilePictures(...args),
}))

import FriendsList from '../FriendsList.jsx'
import WeeklyXpLeaderboard from '../WeeklyXpLeaderboard.jsx'

const pictures = {
  7: { avatar: { body: 'male', hair: 'mohawk', background: '#e04848' }, equipped: {} },
}

afterEach(() => {
  cleanup()
  rpc.mockReset()
  getProfilePictures.mockReset()
})

function circleFor(name) {
  return screen.getByText(name).closest('li').querySelector('.profile-picture')
}

const backgroundOf = (circle) => circle.querySelector('.profile-picture-disc').getAttribute('fill')
const headOf = (circle) => circle.querySelector('[data-layer="hair"]')

describe('Friend profile pictures', () => {
  it('shows each friend as a head on their background in the friends list', async () => {
    rpc.mockResolvedValue({
      data: [
        { other_userdata_id: 7, username: 'rex', level: 3, last_studied_at: null },
        { other_userdata_id: 8, username: 'ivy', level: 1, last_studied_at: null },
      ],
      error: null,
    })
    getProfilePictures.mockResolvedValue(pictures)

    render(<FriendsList />, { wrapper: MemoryRouter })

    await waitFor(() => expect(headOf(circleFor('@rex'))).not.toBeNull())
    expect(getProfilePictures).toHaveBeenCalledWith([7, 8])
    expect(backgroundOf(circleFor('@rex'))).toBe('#e04848')
    expect(circleFor('@ivy')).toHaveTextContent('I')
    expect(headOf(circleFor('@ivy'))).toBeNull()
    expect(screen.getByRole('link', { name: "View @rex's profile" })).toHaveAttribute('href', '/u/rex')
  })

  it('shows profile pictures on the weekly XP leaderboard', async () => {
    rpc.mockResolvedValue({
      data: [{ userdata_id: 7, username: 'rex', level: 3, weekly_xp: 40, is_self: false }],
      error: null,
    })
    getProfilePictures.mockResolvedValue(pictures)

    render(<WeeklyXpLeaderboard />, { wrapper: MemoryRouter })

    await waitFor(() => expect(headOf(circleFor('@rex'))).not.toBeNull())
    expect(backgroundOf(circleFor('@rex'))).toBe('#e04848')
  })

  it('links leaderboard names to profiles, and your own row to your profile', async () => {
    rpc.mockResolvedValue({
      data: [
        { userdata_id: 1, username: 'me', level: 3, weekly_xp: 90, is_self: true },
        { userdata_id: 7, username: 'rex', level: 3, weekly_xp: 40, is_self: false },
      ],
      error: null,
    })
    getProfilePictures.mockResolvedValue(pictures)

    render(<WeeklyXpLeaderboard />, { wrapper: MemoryRouter })

    const mine = await screen.findByRole('link', { name: 'View your profile' })
    expect(mine).toHaveAttribute('href', '/profile')
    expect(screen.getByRole('link', { name: "View @rex's profile" })).toHaveAttribute('href', '/u/rex')
  })
})
