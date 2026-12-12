import { afterEach, describe, expect, it } from 'vitest'
import { clearAvatarCache, readAvatarCache, writeAvatarCache } from '../avatarCache.js'

// A stand-in for localStorage.
function makeStorage(initial = {}) {
  const data = { ...initial }
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value)
    },
    removeItem: (key) => {
      delete data[key]
    },
    data,
  }
}

const entry = {
  authId: 'user-a',
  avatar: { body: 'male', hair: 'short' },
  equipped: { hat: 'head/crown' },
}

describe('avatar cache', () => {
  afterEach(() => clearAvatarCache(makeStorage()))

  it('returns nothing before anything is saved', () => {
    expect(readAvatarCache('user-a', makeStorage())).toBeNull()
  })

  it('returns nothing without an account', () => {
    const storage = makeStorage()
    writeAvatarCache(entry, storage)
    expect(readAvatarCache(null, storage)).toBeNull()
  })

  it('gives back the saved avatar for the same account', () => {
    const storage = makeStorage()
    writeAvatarCache(entry, storage)
    expect(readAvatarCache('user-a', storage)).toEqual(entry)
  })

  it('never gives one account the avatar of another', () => {
    const storage = makeStorage()
    writeAvatarCache(entry, storage)
    expect(readAvatarCache('user-b', storage)).toBeNull()
  })

  it('reads a saved avatar back after a reload', () => {
    const storage = makeStorage()
    writeAvatarCache(entry, storage)
    // A reload empties memory but keeps storage.
    clearAvatarCache(makeStorage())
    expect(readAvatarCache('user-a', storage)).toEqual(entry)
  })

  it('ignores a broken or incomplete saved entry', () => {
    expect(
      readAvatarCache('user-a', makeStorage({ 'studyquest:my-avatar': '{not json' })),
    ).toBeNull()
    expect(
      readAvatarCache(
        'user-a',
        makeStorage({ 'studyquest:my-avatar': JSON.stringify({ authId: 'user-a' }) }),
      ),
    ).toBeNull()
  })

  it('still works when storage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {},
    }
    writeAvatarCache(entry, broken)
    expect(readAvatarCache('user-a', broken)).toEqual(entry)
  })
})
