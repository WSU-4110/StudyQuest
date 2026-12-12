import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { isAvatarSet } from '../lib/avatarOptions.js'
import { loadMyAvatar } from '../services/avatar.js'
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

    loadMyAvatar(authId)
      .then((stored) => {
        // null means the players's row isn't created yet; check again on the next page.
        if (!active || stored === null) return
        markPrompted(authId)
        if (!isAvatarSet(stored)) {
          navigate('/avatar', { replace: true, state: { firstTime: true } })
        }
      })
      .catch((error) => console.error('Could not check the avatar:', error))

    return () => {
      active = false
    }
  }, [authId, loading, pathname, navigate])

  return null
}