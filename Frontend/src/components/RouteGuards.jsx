import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'

export const SIGNED_IN_HOME = '/home'
export const SIGNED_OUT_HOME = '/'

export function PixelLoader({ label = 'Loading' }) {
  return (
    <div className="pixel-loader" role="status">
      <span>
        {label}
        <span className="pixel-loader-dots" aria-hidden="true" />
      </span>
    </div>
  )
}

// Signed-out visitors are sent to the public home page.
export function RequireAuth({ children }) {
  const { session, loading } = useAuth()

  if (loading) return <PixelLoader />
  if (!session) return <Navigate to={SIGNED_OUT_HOME} replace />
  return children
}

export function RequireLogin({ children }) {
  const { session, loading } = useAuth()

  if (loading) return <PixelLoader />
  if (!session) return <Navigate to="/login" replace />
  return children
}

// Signed-in users skip the public home page and go to their dashboard, unless
// they asked for it with the navbar logo (state.showLanding).
// While auth is still loading, show the loader instead of flashing the
// public page.
export function RedirectIfSignedIn({ children }) {
  const { session, loading } = useAuth()
  const { state } = useLocation()

  if (loading) return <PixelLoader />
  if (session && !state?.showLanding) {
    return <Navigate to={SIGNED_IN_HOME} replace />
  }
  return children
}
