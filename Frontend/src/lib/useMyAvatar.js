import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { loadMyAvatar } from '../services/avatar.js'
import { getUserId, loadEquipped, toAssetMap } from '../services/shop.js'
import { readAvatarCache, writeAvatarCache } from './avatarCache.js'

// Style for an avatar that isn't ready yet: it keeps its space but draws
// nothing, so the default avatar never flashes before the real one.
export const HIDDEN = Object.freeze({ visibility: 'hidden' })

// Returns { avatar, equipped, ready } for the signed-in player. Pass avatar
// and equipped to <PixelAvatar />. ready is false only the first time an
// account's avatar is loading, so callers can hide the avatar until then.
export default function useMyAvatar() {
  const { session, loading: authLoading } = useAuth()
  const authId = session?.user?.id ?? null

  const [loaded, setLoaded] = useState(() => readAvatarCache(authId))

  useEffect(() => {
    if (authLoading || !authId) return

    let active = true

    async function loadEquippedAssets() {
      const userId = await getUserId(authId)
      return userId ? toAssetMap(await loadEquipped(userId)) : {}
    }

    // Each part loads on its own, so a shop problem doesn't hide the avatar.
    async function load() {
      const [avatar, equipped] = await Promise.allSettled([
        loadMyAvatar(authId),
        loadEquippedAssets(),
      ])
      if (avatar.status === 'rejected') console.error('Failed to load avatar:', avatar.reason)
      if (equipped.status === 'rejected') {
        console.error('Failed to load equipped items:', equipped.reason)
      }
      if (!active) return

      // Keep the cached part when only one of the two loads failed.
      const previous = readAvatarCache(authId)
      const entry = {
        authId,
        avatar: avatar.value ?? previous?.avatar ?? {},
        equipped: equipped.value ?? previous?.equipped ?? {},
      }
      writeAvatarCache(entry)
      setLoaded(entry)
    }

    load()
    window.addEventListener('studyquest:avatar-updated', load)

    return () => {
      active = false
      window.removeEventListener('studyquest:avatar-updated', load)
    }
  }, [authId, authLoading])

  const current = loaded?.authId === authId ? loaded : readAvatarCache(authId)
  return current
    ? { avatar: current.avatar, equipped: current.equipped, ready: true }
    : { avatar: {}, equipped: {}, ready: false }
}
