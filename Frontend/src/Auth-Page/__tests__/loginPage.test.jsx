import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Signed out, with a stand-in for Supabase's reset email call.
const resetPasswordForEmail = vi.fn(async () => ({ error: null }))

vi.mock('../AuthContext.jsx', () => ({
  useAuth: () => ({ session: null, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({
  isSupabaseConfigured: true,
  setRememberMe: vi.fn(),
  supabase: { auth: { resetPasswordForEmail: (...args) => resetPasswordForEmail(...args) } },
}))

import LoginPage from '../App.jsx'

function renderLogin() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <LoginPage />
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  resetPasswordForEmail.mockClear()
})

describe('Login page', () => {
  it('starts on Log in, with no username field', () => {
    renderLogin()

    expect(screen.getByRole('heading', { name: 'Welcome back, hero' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log in' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByLabelText(/Username/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue my quest' })).toBeInTheDocument()
  })

  it('shows the username field after switching to Sign up', () => {
    renderLogin()

    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(screen.getByRole('heading', { name: 'Begin your adventure' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Username/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Forgot password?' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create my account' })).toBeInTheDocument()
  })

  it('labels the password field without the buttons beside it', () => {
    renderLogin()

    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))

    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument()
  })

  it('asks for an email before sending a reset link', async () => {
    renderLogin()

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email address first')
    expect(resetPasswordForEmail).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'hero@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Password reset link sent')
    expect(resetPasswordForEmail).toHaveBeenCalledWith('hero@example.com', expect.any(Object))
  })
})
