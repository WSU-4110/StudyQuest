import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { clearAvatarCache } from '../../lib/avatarCache.js'
import * as avatar from '../../services/avatar.js'
import * as profiles from '../../services/profiles.js'
import EditProfilePage from '../EditProfilePage.jsx'

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: { user: { id: 'auth-1' } }, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({ supabase: null }))
vi.mock('../../lib/userProfile.js', () => ({ ensureUserProfile: vi.fn() }))
vi.mock('../../services/avatar.js', () => ({
  loadMyAvatar: vi.fn(),
  saveMyAvatar: vi.fn(),
}))
vi.mock('../../services/profiles.js', () => ({
  getMyProfile: vi.fn(),
  isUsernameAvailable: vi.fn(),
  updateProfile: vi.fn(),
}))

async function renderPage() {
  render(
    <MemoryRouter initialEntries={['/profile/edit']}>
      <EditProfilePage />
    </MemoryRouter>,
  )
  await screen.findByText(/Mullet/)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled())
}

beforeEach(() => {
  vi.clearAllMocks()
  profiles.getMyProfile.mockResolvedValue({ username: 'rex', bio: 'hi' })
  profiles.isUsernameAvailable.mockResolvedValue(true)
  profiles.updateProfile.mockResolvedValue()
  avatar.loadMyAvatar.mockResolvedValue({ body: 'male', hair: 'mullet' })
  avatar.saveMyAvatar.mockImplementation(async (_authId, look) => look)
})

afterEach(() => {
  cleanup()
  clearAvatarCache()
})

describe('Edit profile page', () => {
  it('edits the avatar on the page, with no title picker or link to another page', async () => {
    await renderPage()

    expect(screen.getByRole('button', { name: 'Next hairstyle' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit Avatar' })).toBeNull()
    expect(screen.queryByLabelText('Player Title')).toBeNull()
  })

  it('shows every colour palette, including the profile picture background', async () => {
    await renderPage()

    for (const label of ['Hair colour', 'Skin', 'Shirt', 'Pants', 'Shoes', 'Background']) {
      expect(screen.getByRole('group', { name: label })).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('button', { name: 'Shirt: Teal' }))
    expect(screen.getByRole('button', { name: 'Shirt: Teal' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the background colour behind the avatar preview', async () => {
    await renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Background: Gold' }))

    expect(document.querySelector('.avatar-stage')).toHaveStyle({ background: '#ffd23f' })
    expect(document.querySelector('.profile-picture-disc')).toBeNull()
  })

  it('saves a changed avatar with Save Changes', async () => {
    await renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Next hairstyle' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() =>
      expect(avatar.saveMyAvatar).toHaveBeenCalledWith('auth-1', expect.objectContaining({ hair: 'surfer' })),
    )
    expect(profiles.updateProfile).not.toHaveBeenCalled()
  })

  it('leaves the avatar alone when only the bio changes', async () => {
    await renderPage()

    fireEvent.change(screen.getByLabelText('Bio'), { target: { value: 'new bio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(profiles.updateProfile).toHaveBeenCalledWith('rex', 'new bio'))
    expect(avatar.saveMyAvatar).not.toHaveBeenCalled()
  })

  it('says so when the profile saves but the avatar does not', async () => {
    avatar.saveMyAvatar.mockRejectedValue(new Error('Avatar failed'))
    await renderPage()

    fireEvent.change(screen.getByLabelText('Bio'), { target: { value: 'new bio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next hairstyle' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Some of your changes were saved, but not all. Avatar failed',
    )
  })
})
