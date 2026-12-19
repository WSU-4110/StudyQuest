import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { readAvatarCache, writeAvatarCache } from '../lib/avatarCache.js'
import { normalizeAvatar } from '../lib/avatarOptions.js'
import { ensureUserProfile } from '../lib/userProfile.js'
import { loadMyAvatar, saveMyAvatar } from '../services/avatar.js'

// Keeps the cached avatar other pages draw from up to date. Only an existing
// entry is updated, since a new one wouldn't know the equipped items.
function updateCachedAvatar(authId, avatar) {
  const cached = readAvatarCache(authId)
  if (cached) writeAvatarCache({ ...cached, avatar })
}

const sameLook = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export default function useAvatarEditor() {
  const { session } = useAuth()
  const authId = session?.user?.id ?? null

  // The cached look draws straight away. With none, the preview stays hidden
  // until the saved look loads, so the default avatar never flashes.
  const [cached] = useState(() => readAvatarCache(authId))
  const [look, setLook] = useState(() => normalizeAvatar(cached?.avatar))
  const [savedLook, setSavedLook] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | saving
  const [message, setMessage] = useState('')
  const loadedFor = useRef(null)

  // Load once per signed-in account, so a token refresh never wipes unsaved edits.
  useEffect(() => {
    if (!authId || loadedFor.current === authId) return
    loadedFor.current = authId

    async function load() {
      let stored = await loadMyAvatar(authId)
      if (stored === null) {
        await ensureUserProfile(session) // a brand-new player has no users row yet
        stored = await loadMyAvatar(authId)
      }
      return stored ?? {}
    }

    load()
      .then((stored) => {
        setLook(normalizeAvatar(stored))
        setSavedLook(normalizeAvatar(stored))
        updateCachedAvatar(authId, stored)
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setStatus('ready'))
  }, [authId, session])

  function update(next) {
    setLook(normalizeAvatar(next))
    setMessage('')
  }

  async function save() {
    setStatus('saving')
    setMessage('')
    try {
      const stored = await saveMyAvatar(authId, look)
      updateCachedAvatar(authId, stored)
      setSavedLook(look)
      return stored
    } finally {
      setStatus('ready')
    }
  }

  return {
    look,
    update,
    save,
    status,
    busy: status !== 'ready',
    shown: Boolean(cached) || status !== 'loading',
    dirty: savedLook !== null && !sameLook(look, savedLook),
    message,
    setMessage,
  }
}
