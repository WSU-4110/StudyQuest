import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

let auth = { session: null, loading: false }

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({ useAuth: () => auth }))

import { RequireLogin } from '../RouteGuards.jsx'

function open(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/shop"
          element={
            <RequireLogin>
              <p>Shop page</p>
            </RequireLogin>
          }
        />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  auth = { session: null, loading: false }
})

describe('RequireLogin', () => {
  it('sends signed-out visitors to the login page', () => {
    open('/shop')

    expect(screen.getByText('Login page')).toBeTruthy()
    expect(screen.queryByText('Shop page')).toBeNull()
  })

  it('shows the page to signed-in players', () => {
    auth = { session: { user: { id: 'user-1' } }, loading: false }
    open('/shop')

    expect(screen.getByText('Shop page')).toBeTruthy()
  })

  it('waits while sign-in is still being checked', () => {
    auth = { session: null, loading: true }
    open('/shop')

    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByText('Login page')).toBeNull()
  })
})
