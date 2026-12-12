// The last avatar loaded for the signed-in player, kept in memory and in
// localStorage, so it can be drawn straight away on the next page or after a
// reload instead of flashing the default avatar while the real one loads.
// Each entry records the account it belongs to ({ authId, avatar, equipped }),
// so another account's avatar is never shown.

const CACHE_KEY = 'studyquest:my-avatar'

let memory = null

function getStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function isEntry(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.authId === 'string' &&
    value.avatar !== null &&
    typeof value.avatar === 'object' &&
    value.equipped !== null &&
    typeof value.equipped === 'object'
  )
}

export function readAvatarCache(authId, storage = getStorage()) {
  if (!authId) return null
  if (memory?.authId === authId) return memory

  try {
    const saved = JSON.parse(storage?.getItem(CACHE_KEY) ?? 'null')
    if (isEntry(saved) && saved.authId === authId) {
      memory = saved
      return saved
    }
  } catch {
    // A broken entry is ignored; the avatar just loads normally.
  }
  return null
}

export function writeAvatarCache(entry, storage = getStorage()) {
  memory = entry
  try {
    storage?.setItem(CACHE_KEY, JSON.stringify(entry))
  } catch {
    // Storage can be full or blocked; the in-memory copy still works.
  }
}

export function clearAvatarCache(storage = getStorage()) {
  memory = null
  try {
    storage?.removeItem(CACHE_KEY)
  } catch {
    // Nothing to clear.
  }
}
