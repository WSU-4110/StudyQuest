import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock Supabase so no real client or network connection is created.
// vi.hoisted keeps one createClient mock even when the module is re-imported.
const { createClient } = vi.hoisted(() => ({
  createClient: vi.fn(() => ({ auth: {} })),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const REMEMBER_KEY = 'studyquest-remember-me'
const SESSION_KEY = 'sb-test-auth-token'

// A simple in-memory stand-in for the browser's localStorage and sessionStorage.
function fakeStorage() {
  const items = new Map()
  return {
    getItem: vi.fn((key) => (items.has(key) ? items.get(key) : null)),
    setItem: vi.fn((key, value) => items.set(key, String(value))),
    removeItem: vi.fn((key) => items.delete(key)),
  }
}

let local
let session

// supabaseClient.js reads its keys when it is first imported, so each test
// sets the environment first and then imports a fresh copy of the module.
async function loadClient({ url = 'https://studyquest.supabase.co', key = 'anon-key' } = {}) {
  vi.stubEnv('VITE_SUPABASE_URL', url)
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', key)
  vi.resetModules()
  return import('../supabaseClient.js')
}

// The storage object supabaseClient.js hands to Supabase for saving the login session.
function authStorage() {
  return createClient.mock.calls[0][2].auth.storage
}

beforeEach(() => {
  vi.clearAllMocks()
  local = fakeStorage()
  session = fakeStorage()
  vi.stubGlobal('localStorage', local)
  vi.stubGlobal('sessionStorage', session)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('isSupabaseConfigured and the client', () => {
  it('creates a client that keeps and refreshes the session when both keys are set', async () => {
    const { isSupabaseConfigured, supabase } = await loadClient()

    expect(isSupabaseConfigured).toBe(true)
    expect(supabase).not.toBeNull()
    expect(createClient).toHaveBeenCalledWith(
      'https://studyquest.supabase.co',
      'anon-key',
      expect.objectContaining({
        auth: expect.objectContaining({ persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }),
      }),
    )
  })

  it('creates no client when the anon key is missing', async () => {
    const { isSupabaseConfigured, supabase } = await loadClient({ key: '' })

    expect(isSupabaseConfigured).toBe(false)
    expect(supabase).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('creates no client when the project URL is missing', async () => {
    const { isSupabaseConfigured, supabase } = await loadClient({ url: '' })

    expect(isSupabaseConfigured).toBe(false)
    expect(supabase).toBeNull()
  })
})

describe('setRememberMe', () => {
  it('saves "true" when the user checks "Keep me logged in"', async () => {
    const { setRememberMe } = await loadClient()

    setRememberMe(true)

    expect(local.setItem).toHaveBeenCalledWith(REMEMBER_KEY, 'true')
  })

  it('saves "false" when the user leaves "Keep me logged in" unchecked', async () => {
    const { setRememberMe } = await loadClient()

    setRememberMe(false)

    expect(local.setItem).toHaveBeenCalledWith(REMEMBER_KEY, 'false')
  })

  it('always saves the choice in localStorage, never sessionStorage', async () => {
    const { setRememberMe } = await loadClient()

    setRememberMe(false)

    expect(session.setItem).not.toHaveBeenCalled()
  })
})

describe('authStorage.setItem', () => {
  it('saves the login session in localStorage when "Keep me logged in" is checked', async () => {
    const { setRememberMe } = await loadClient()
    setRememberMe(true)

    authStorage().setItem(SESSION_KEY, 'session-data')

    expect(local.getItem(SESSION_KEY)).toBe('session-data')
    expect(session.getItem(SESSION_KEY)).toBeNull()
  })

  it('saves the login session in sessionStorage when "Keep me logged in" is unchecked', async () => {
    const { setRememberMe } = await loadClient()
    setRememberMe(false)

    authStorage().setItem(SESSION_KEY, 'session-data')

    expect(session.getItem(SESSION_KEY)).toBe('session-data')
    expect(local.getItem(SESSION_KEY)).toBeNull()
  })

  it('uses localStorage by default when the user has never made a choice', async () => {
    await loadClient()

    authStorage().setItem(SESSION_KEY, 'session-data')

    expect(local.getItem(SESSION_KEY)).toBe('session-data')
  })
})

describe('authStorage.getItem', () => {
  it('reads the session from localStorage when "Keep me logged in" is checked', async () => {
    const { setRememberMe } = await loadClient()
    setRememberMe(true)
    local.setItem(SESSION_KEY, 'remembered-session')

    expect(authStorage().getItem(SESSION_KEY)).toBe('remembered-session')
  })

  it('reads the session from sessionStorage when "Keep me logged in" is unchecked', async () => {
    const { setRememberMe } = await loadClient()
    setRememberMe(false)
    session.setItem(SESSION_KEY, 'tab-only-session')
    local.setItem(SESSION_KEY, 'old-remembered-session')

    expect(authStorage().getItem(SESSION_KEY)).toBe('tab-only-session')
  })

  it('returns null when no session is saved', async () => {
    await loadClient()

    expect(authStorage().getItem(SESSION_KEY)).toBeNull()
  })
})

describe('authStorage.removeItem', () => {
  it('clears the session from both localStorage and sessionStorage on sign out', async () => {
    await loadClient()
    local.setItem(SESSION_KEY, 'remembered-session')
    session.setItem(SESSION_KEY, 'tab-only-session')

    authStorage().removeItem(SESSION_KEY)

    expect(local.getItem(SESSION_KEY)).toBeNull()
    expect(session.getItem(SESSION_KEY)).toBeNull()
  })

  it('leaves the "Keep me logged in" choice in place', async () => {
    const { setRememberMe } = await loadClient()
    setRememberMe(false)

    authStorage().removeItem(SESSION_KEY)

    expect(local.getItem(REMEMBER_KEY)).toBe('false')
  })
})
