import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { ensureUserProfile } from '../lib/userProfile.js'
import {
  cloneStudySet as cloneStudySetInDb,
  DEFAULT_VISIBILITY,
  deleteStudySet,
  fetchStudySet,
  isVisibility,
  loadMyStudySets,
  parseTags,
  saveStudySet,
} from '../lib/studySets.js'

const StudySetContext = createContext(null)

// Fields a set gets from the create/edit form.
function formFields({ title, cards, subject, tags, visibility }) {
  return {
    title,
    cards,
    subject: String(subject ?? '').trim(),
    tags: parseTags(tags ?? []),
    visibility: isVisibility(visibility) ? visibility : DEFAULT_VISIBILITY,
  }
}

export function StudySetProvider({ children }) {
  const { session, loading: authLoading } = useAuth()
  // The signed-in user's own sets, newest first.
  const [studySets, setStudySets] = useState([])
  // Other people's sets opened from Discover or a friend, by id.
  const [sharedSets, setSharedSets] = useState({})
  const [profileReady, setProfileReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const studySetsRef = useRef(studySets)
  const sessionRef = useRef(session)

  useEffect(() => {
    studySetsRef.current = studySets
  }, [studySets])

  useEffect(() => {
    sessionRef.current = session
  }, [session])

  const userId = session?.user?.id ?? null
  const isPersisted = Boolean(session && profileReady)

  useEffect(() => {
    let cancelled = false

    async function syncProfile() {
      if (authLoading) return

      setSharedSets({})

      if (!userId) {
        setStudySets([])
        studySetsRef.current = []
        setProfileReady(false)
        setError(null)
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        // Still needed: it creates the users row other features rely on.
        await ensureUserProfile(sessionRef.current)
        if (cancelled) return

        const sets = await loadMyStudySets(userId)
        if (cancelled) return
        setStudySets(sets)
        studySetsRef.current = sets
        setProfileReady(true)
      } catch (err) {
        if (cancelled) return
        setProfileReady(false)
        setStudySets([])
        studySetsRef.current = []
        setError(err.message ?? 'Failed to sync study sets.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    syncProfile()

    return () => {
      cancelled = true
    }
  }, [userId, authLoading])

  function replaceSets(nextSets) {
    setStudySets(nextSets)
    studySetsRef.current = nextSets
  }

  function persist(set, failureMessage) {
    if (!sessionRef.current) return
    saveStudySet(set).catch((err) => {
      setError(err.message ?? failureMessage)
    })
  }

  function addStudySet(fields) {
    const newSet = {
      id: crypto.randomUUID(),
      ownerId: userId,
      ...formFields(fields),
      playCount: 0,
      clonedFrom: null,
      createdAt: new Date().toISOString(),
    }

    replaceSets([newSet, ...studySetsRef.current])
    persist(newSet, 'Failed to save study set.')
    return newSet
  }

  const getStudySet = useCallback(
    (id) => studySets.find((set) => set.id === id) ?? sharedSets[id] ?? null,
    [studySets, sharedSets],
  )

  function isOwnStudySet(id) {
    return studySets.some((set) => set.id === id)
  }

  function updateStudySet(id, fields) {
    let updated = null
    const nextSets = studySetsRef.current.map((set) => {
      if (set.id !== id) return set
      updated = {
        ...set,
        ...formFields({
          subject: set.subject,
          tags: set.tags,
          visibility: set.visibility,
          ...fields,
        }),
        updatedAt: new Date().toISOString(),
      }
      return updated
    })

    if (!updated) return
    replaceSets(nextSets)
    persist(updated, 'Failed to update study set.')
  }

  function removeStudySet(id) {
    replaceSets(studySetsRef.current.filter((set) => set.id !== id))

    if (sessionRef.current) {
      deleteStudySet(id).catch((err) => {
        setError(err.message ?? 'Failed to delete study set.')
      })
    }
  }

  // Loads a set that isn't one of yours (a public set or a friend's) so it
  // can be viewed and played. Resolves to the set, or null if it's hidden.
  const loadStudySet = useCallback(async (id) => {
    const own = studySetsRef.current.find((set) => set.id === id)
    if (own) return own
    if (!sessionRef.current) return null

    const set = await fetchStudySet(id)
    if (set) {
      setSharedSets((prev) => ({ ...prev, [id]: set }))
    }
    return set
  }, [])

  // Copies a set into your library as a new private set and returns it.
  async function cloneStudySet(id) {
    if (!sessionRef.current) {
      throw new Error('Sign in to clone study sets.')
    }

    const newId = await cloneStudySetInDb(id)
    const copy = await fetchStudySet(newId)
    if (!copy) {
      throw new Error('The copy was made but could not be loaded.')
    }

    replaceSets([copy, ...studySetsRef.current])
    return copy
  }

  return (
    <StudySetContext.Provider
      value={{
        studySets,
        addStudySet,
        updateStudySet,
        getStudySet,
        isOwnStudySet,
        loadStudySet,
        cloneStudySet,
        removeStudySet,
        loading,
        error,
        isPersisted,
      }}
    >
      {children}
    </StudySetContext.Provider>
  )
}

export function useStudySets() {
  const context = useContext(StudySetContext)
  if (!context) {
    throw new Error('useStudySets must be used within a StudySetProvider')
  }
  return context
}

// One set by id: yours, or a public or friend's set loaded on demand.
// loading stays true until the set is found or known to be missing.
export function useStudySet(id) {
  const { getStudySet, loadStudySet, loading: setsLoading } = useStudySets()
  const studySet = getStudySet(id)
  const [lookup, setLookup] = useState({ id: null, done: false })

  useEffect(() => {
    if (!id || studySet || setsLoading) return
    let active = true

    setLookup({ id, done: false })
    loadStudySet(id)
      .catch(() => null)
      .finally(() => {
        if (active) setLookup({ id, done: true })
      })

    return () => {
      active = false
    }
  }, [id, studySet, setsLoading, loadStudySet])

  const lookedUp = lookup.id === id && lookup.done
  return {
    studySet,
    loading: !studySet && Boolean(id) && (setsLoading || !lookedUp),
  }
}
