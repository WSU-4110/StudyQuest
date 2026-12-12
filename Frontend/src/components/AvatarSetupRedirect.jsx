import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { loadAvatar } from '../services/avatar.js'
import { SIGNED_IN_HOME, SIGNED_OUT_HOME } from './RouteGuards.jsx'

const ENTRY_PATHS = [SIGNED_IN_HOME, SIGNED_OUT_HOME]
const keyFor = (authId) => `studyquest:avatar-prompted:${authId}`

function wasPrompted(authId) {
  try {
    return sessionStorage.getItem(keyFor(authId)) === 'true'
  } catch {
    return false
  }
}

function markPrompted(authId) {
  try {
    sessionStorage.setItem(keyFor(authId), 'true')
  } catch {
    // Storage can be blocked. The player may then be prompted again on reload.
  }
}

// Sends players who have not made an avatar yet to the character screen, once
// per browser session. Renders nothing.
export default function AvatarSetupRedirect() {
  const { session, loading } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const authId = session?.user?.id ?? null

  useEffect(() => {
    if (loading || !authId || !ENTRY_PATHS.includes(pathname) || wasPrompted(authId)) {
      return
    }

    let active = true

    loadAvatar(session)
      .then((stored) => {
        if (!active) return
        markPrompted(authId)
        if (Object.keys(stored).length === 0) {
          navigate('/avatar', { replace: true, state: { firstTime: true } })
        }
      })
      .catch((error) => console.error('Could not check the avatar:', error))

    return () => {
      active = false
    }
  }, [authId, loading, pathname, session, navigate])

  return null
}