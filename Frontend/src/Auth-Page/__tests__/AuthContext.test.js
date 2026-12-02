import { describe, it, expect, vi, beforeEach } from 'vitest'

// AuthProvider and useAuth are React hooks code. To unit test them without a browser,
// React's useState, useEffect and useContext are replaced with small stand-ins that
// record what the component does, so each test can run the effect by hand.
const hooks = vi.hoisted(() => ({ states: [], effects: [], context: undefined }))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useState: (initial) => {
      const slot = { value: initial }
      slot.set = vi.fn((next) => {
        slot.value = next
      })
      hooks.states.push(slot)
      return [slot.value, slot.set]
    },
    useEffect: (effect) => {
      hooks.effects.push(effect)
    },
    useContext: () => hooks.context,
  }
})

// Mock Supabase so no real login happens. The getters let a test switch
// between a configured client and no client at all.
const supabaseState = vi.hoisted(() => ({ client: null, configured: true }))

vi.mock('../../lib/supabaseClient.js', () => ({
  get supabase() {
    return supabaseState.client
  },
  get isSupabaseConfigured() {
    return supabaseState.configured
  },
}))

import { AuthProvider, useAuth } from '../AuthContext.jsx'

const fakeSession = { access_token: 'token-123', user: { id: 'user-1', email: 'sal@example.com' } }

function fakeClient() {
  const unsubscribe = vi.fn()
  return {
    unsubscribe,
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: fakeSession } }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe } } }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  }
}

// Renders AuthProvider once and returns the value it gives to the rest of the app,
// plus its two pieces of state: [0] is the session and [1] is loading.
function renderProvider() {
  const element = AuthProvider({ children: 'app' })
  const [sessionState, loadingState] = hooks.states
  return { element, value: element.props.value, sessionState, loadingState }
}

// Waits for the getSession promise inside the effect to finish.
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  hooks.states = []
  hooks.effects = []
  hooks.context = undefined
  supabaseState.client = fakeClient()
  supabaseState.configured = true
})

describe('AuthProvider', () => {
  it('starts with no session and loading while it checks for a saved login', () => {
    const { value } = renderProvider()

    expect(value.session).toBeNull()
    expect(value.loading).toBe(true)
    expect(value.isConfigured).toBe(true)
  })

  it('passes its children through to the page', () => {
    const { element } = renderProvider()

    expect(element.props.children).toBe('app')
  })

  it('loads the saved session and stops loading', async () => {
    const { sessionState, loadingState } = renderProvider()

    hooks.effects[0]()
    await flushPromises()

    expect(supabaseState.client.auth.getSession).toHaveBeenCalledTimes(1)
    expect(sessionState.set).toHaveBeenCalledWith(fakeSession)
    expect(loadingState.set).toHaveBeenCalledWith(false)
  })

  it('updates the session when the user logs in or out', () => {
    const { sessionState, loadingState } = renderProvider()

    hooks.effects[0]()
    const onChange = supabaseState.client.auth.onAuthStateChange.mock.calls[0][0]
    onChange('SIGNED_IN', fakeSession)
    onChange('SIGNED_OUT', null)

    expect(sessionState.set).toHaveBeenNthCalledWith(1, fakeSession)
    expect(sessionState.set).toHaveBeenLastCalledWith(null)
    expect(loadingState.set).toHaveBeenCalledWith(false)
  })

  it('stops listening for login changes when it unmounts', () => {
    renderProvider()

    const cleanup = hooks.effects[0]()
    cleanup()

    expect(supabaseState.client.unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('stops loading right away and calls nothing when Supabase is not configured', () => {
    supabaseState.client = null
    supabaseState.configured = false
    const { value, loadingState } = renderProvider()

    const cleanup = hooks.effects[0]()

    expect(value.loading).toBe(false)
    expect(value.isConfigured).toBe(false)
    expect(loadingState.set).toHaveBeenCalledWith(false)
    expect(cleanup).toBeUndefined()
  })
})

describe('signOut', () => {
  it('signs the user out through Supabase', async () => {
    const { value } = renderProvider()

    await value.signOut()

    expect(supabaseState.client.auth.signOut).toHaveBeenCalledTimes(1)
  })

  it('does nothing and does not throw when Supabase is not configured', async () => {
    supabaseState.client = null
    const { value } = renderProvider()

    await expect(value.signOut()).resolves.toBeUndefined()
  })
})

describe('useAuth', () => {
  it('returns the session, loading flag, signOut and isConfigured from AuthProvider', () => {
    const providerValue = { session: fakeSession, loading: false, signOut: vi.fn(), isConfigured: true }
    hooks.context = providerValue

    expect(useAuth()).toBe(providerValue)
  })

  it('throws a clear error when used outside AuthProvider', () => {
    hooks.context = null

    expect(() => useAuth()).toThrow('useAuth must be used within an AuthProvider')
  })
})
