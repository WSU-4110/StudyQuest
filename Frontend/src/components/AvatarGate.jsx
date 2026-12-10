import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { isAvatarSet } from '../lib/avatarOptions.js'
import { loadMyAvatar } from '../services/avatar.js'
import { PixelLoader } from './RouteGuards.jsx'

export const CREATE_AVATAR_PATH = '/create-avatar'

const skipKey = (authId) => `studyquest:avatar-skipped:${authId}`

// "Skip for now" lasts until the tab is closed, then the player is asked again.
export function skipAvatarSetup(authId) {
  try {
    globalThis.sessionStorage?.setItem(skipKey(authId), 'true')
  } catch {
    // Storage can be blocked. The player is then asked again next visit.
  }
}

function hasSkipped(authId) {
  try {
    return globalThis.sessionStorage?.getItem(skipKey(authId)) === 'true'
  } catch {
    return false
  }
}

// Sends players who haven't made an avatar to the avatar setup page.
// Use inside RequireAuth. If the check fails, the page shows as normal.
export function RequireAvatar({ children }) {
  const { session } = useAuth()
  const authId = session?.user?.id ?? null
  const skipped = authId ? hasSkipped(authId) : true
  const [check, setCheck] = useState({ authId: null, needsAvatar: false })

  useEffect(() => {
    if (!authId || skipped) return

    let active = true
    loadMyAvatar(authId)
      .then((avatar) => {
        if (active) setCheck({ authId, needsAvatar: !isAvatarSet(avatar) })
      })
      .catch((error) => {
        console.error('Failed to check avatar:', error)
        if (active) setCheck({ authId, needsAvatar: false })
      })

    return () => {
      active = false
    }
  }, [authId, skipped])

  if (skipped) return children
  if (check.authId !== authId) return <PixelLoader />
  if (check.needsAvatar) return <Navigate to={CREATE_AVATAR_PATH} replace />
  return children
}
