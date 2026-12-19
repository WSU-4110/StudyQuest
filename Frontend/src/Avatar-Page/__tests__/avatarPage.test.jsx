import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { clearAvatarCache, readAvatarCache, writeAvatarCache } from '../../lib/avatarCache.js'

const AUTH_ID = 'auth-1'
const MULLET = { body: 'male', hair: 'mullet' }

// Each test decides when the saved avatar finishes loading.
let finishLoading
const loadMyAvatar = vi.fn(() => new Promise((resolve) => (finishLoading = resolve)))
const saveMyAvatar = vi.fn(async (_authId, avatar) => avatar)

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: { user: { id: AUTH_ID } }, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({ supabase: null }))
vi.mock('../../lib/userProfile.js', () => ({ ensureUserProfile: vi.fn() }))
vi.mock('../../services/avatar.js', () => ({
  loadMyAvatar: (...args) => loadMyAvatar(...args),
  saveMyAvatar: (...args) => saveMyAvatar(...args),
}))

import AvatarPage from '../AvatarPage.jsx'

// Returns the preview. It's found by place, since a hidden one has no accessible name.
function renderPage() {
  const { container } = render(
    <MemoryRouter initialEntries={['/avatar']}>
      <AvatarPage />
    </MemoryRouter>,
  )
  return container.querySelector('.avatar-stage svg')
}

afterEach(() => {
  cleanup()
  clearAvatarCache()
  loadMyAvatar.mockClear()
  saveMyAvatar.mockClear()
})

describe('Avatar page', () => {
  it('hides the preview until the saved look loads, so the default never flashes', async () => {
    const preview = renderPage()
    expect(preview).toHaveStyle({ visibility: 'hidden' })

    await act(async () => finishLoading(MULLET))

    expect(preview).not.toHaveStyle({ visibility: 'hidden' })
    expect(screen.getByText(/Mullet/)).toBeInTheDocument()
  })

  it('draws the cached look straight away while the saved one loads', () => {
    writeAvatarCache({ authId: AUTH_ID, avatar: MULLET, equipped: {} })

    const preview = renderPage()

    expect(preview).not.toHaveStyle({ visibility: 'hidden' })
    expect(screen.getByText(/Mullet/)).toBeInTheDocument()
  })

  it('updates the cached look after saving, keeping the equipped items', async () => {
    const equipped = { hat: 'head/crown' }
    writeAvatarCache({ authId: AUTH_ID, avatar: MULLET, equipped })
    renderPage()
    await act(async () => finishLoading(MULLET))

    fireEvent.click(screen.getByRole('button', { name: 'Next hairstyle' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })))

    expect(readAvatarCache(AUTH_ID)).toMatchObject({ avatar: { hair: 'surfer' }, equipped })
  })
})

describe('Any colour', () => {
  it('picks any colour for the hair, skin and clothes and saves it', async () => {
    renderPage()
    await act(async () => finishLoading(MULLET))

    for (const label of ['Hair colour', 'Skin', 'Shirt', 'Pants', 'Shoes']) {
      expect(screen.getByLabelText(`${label}: Any colour`)).toBeInTheDocument()
    }

    const teal = screen.getByRole('button', { name: 'Shirt: Teal' })
    fireEvent.click(teal)
    fireEvent.change(screen.getByLabelText('Shirt: Any colour'), { target: { value: '#ff8000' } })
    expect(teal).toHaveAttribute('aria-pressed', 'false')

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })))
    expect(saveMyAvatar).toHaveBeenCalledWith(AUTH_ID, expect.objectContaining({ shirt: '#ff8000' }))
  })
})

describe('Profile picture background', () => {
  it('picks a preset or any colour and saves it with the avatar', async () => {
    renderPage()
    await act(async () => finishLoading(MULLET))
    const preview = () =>
      document.querySelector('.avatar-pfp .profile-picture-disc').getAttribute('fill')

    const gold = screen.getByRole('button', { name: 'Background: Gold' })
    fireEvent.click(gold)
    expect(gold).toHaveAttribute('aria-pressed', 'true')
    expect(preview()).toBe('#ffd23f')

    fireEvent.change(screen.getByLabelText('Background: Any colour'), { target: { value: '#00aa88' } })
    expect(preview()).toBe('#00aa88')
    expect(gold).toHaveAttribute('aria-pressed', 'false')

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })))
    expect(saveMyAvatar).toHaveBeenCalledWith(
      AUTH_ID,
      expect.objectContaining({ body: 'male', hair: 'mullet', background: '#00aa88' }),
    )
  })
})
