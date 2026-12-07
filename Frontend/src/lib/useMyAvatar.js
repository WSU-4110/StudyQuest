import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { getUserId, loadEquipped, toAssetMap } from '../services/shop.js'
import { supabase } from './supabaseClient.js'

// The avatar customization screen adds a users.avatar column. Until that migration
// has run in Supabase, leave this false so the app doesn't ask for a missing column.
const AVATAR_COLUMN_EXISTS = false

async function loadAvatarJson(authUserId) {
  if (!AVATAR_COLUMN_EXISTS) return {}
  const { data, error } = await supabase
    .from('users')
    .select('avatar')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data?.avatar ?? {}
}

// Returns { avatar, equipped } for the signed-in player. Pass both to <PixelAvatar />.
export default function useMyAvatar() {
  const { session, loading: authLoading } = useAuth()
  const authId = session?.user?.id ?? null

  // Stored with the account it belongs to, so another account's avatar
  // never shows after switching users.
  const [loaded, setLoaded] = useState({ authId: null, avatar: {}, equipped: {} })

  useEffect(() => {
    if (authLoading || !authId) return

    let active = true

    async function load() {
      try {
        const userId = await getUserId(authId)
        if (!userId) return
        const [avatar, rows] = await Promise.all([
          loadAvatarJson(authId),
          loadEquipped(userId),
        ])
        if (active) setLoaded({ authId, avatar, equipped: toAssetMap(rows) })
      } catch (error) {
        console.error('Failed to load avatar:', error)
      }
    }

    load()
    window.addEventListener('studyquest:avatar-updated', load)

    return () => {
      active = false
      window.removeEventListener('studyquest:avatar-updated', load)
    }
  }, [authId, authLoading])

  return loaded.authId === authId
    ? { avatar: loaded.avatar, equipped: loaded.equipped }
    : { avatar: {}, equipped: {} }
}