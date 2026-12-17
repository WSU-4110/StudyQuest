import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from './StudySetContext.jsx'
import { formatCount, visibilityLabel } from '../lib/studySets.js'
import {
  browseSets,
  DEFAULT_LIBRARY_SORT,
  formatAgo,
  lastEdited,
  LIBRARY_SORTS,
} from '../lib/studySetBrowse.js'
import BookIcon from './BookIcon.jsx'
import './StudySetLibraryPage.css'

const SORT_KEY = 'studyquest.librarySort'

function loadSort() {
  try {
    const saved = localStorage.getItem(SORT_KEY)
    return LIBRARY_SORTS.some((option) => option.value === saved)
      ? saved
      : DEFAULT_LIBRARY_SORT
  } catch {
    return DEFAULT_LIBRARY_SORT
  }
}

function isTyping(target) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

function StudySetLibraryPage() {
  const { session } = useAuth()
  const { studySets, removeStudySet, loading, error, isPersisted } =
    useStudySets()

  const searchRef = useRef(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(loadSort)

  const shownSets = browseSets(studySets, { query, sort })
  const searching = query.trim() !== ''

  // "/" jumps to the search box, as on many sites.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || isTyping(event.target)) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  function changeSort(value) {
    setSort(value)
    try {
      localStorage.setItem(SORT_KEY, value)
    } catch {
      /* the choice just won't be remembered */
    }
  }

  function handleDelete(event, id, title) {
    event.preventDefault()
    event.stopPropagation()
    if (window.confirm(`Delete "${title}"?`)) {
      removeStudySet(id)
    }
  }

  return (
    <main className="study-set-library">
      <div className="library-header">
        <h1 className="pixel-heading">My study sets</h1>
        <div className="library-header-actions">
          <Link className="discover-link pixel-btn pixel-btn--ghost" to="/discover">
            Discover sets
          </Link>
          <Link className="create-link pixel-btn pixel-btn--gold" to="/create">
            Create study set
          </Link>
        </div>
      </div>

      {session && isPersisted ? (
        <p className="library-sync-note">Synced to your account.</p>
      ) : null}

      {!session ? (
        <p className="library-sync-note">
          <Link to="/login">Sign in</Link> to save study sets to your account.
        </p>
      ) : null}

      {error ? <p className="library-sync-error">{error}</p> : null}

      {loading ? (
        <p className="library-sync-note">Loading your study sets…</p>
      ) : null}

      {studySets.length > 0 ? (
        <div className="library-toolbar">
          <div className="search-container">
            <input
              ref={searchRef}
              type="text"
              aria-label="Search study sets"
              aria-describedby="library-search-hint"
              placeholder="Search by title, subject or tag"
              className="search-input px-round"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('')
              }}
            />
            {query ? (
              <button
                type="button"
                className="searchbar-button pixel-btn pixel-btn--ghost"
                onClick={() => {
                  setQuery('')
                  searchRef.current?.focus()
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
          <label className="library-sort">
            Sort
            <select value={sort} onChange={(e) => changeSort(e.target.value)}>
              {LIBRARY_SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      {studySets.length > 0 ? (
        <p id="library-search-hint" className="library-count" aria-live="polite">
          {searching
            ? `${shownSets.length} of ${formatCount(studySets.length, 'set')} match`
            : formatCount(studySets.length, 'set')}
          <span className="library-shortcut"> · Press / to search</span>
        </p>
      ) : null}

      {!loading && studySets.length === 0 ? (
        <div className="empty-state pixel-panel">
          <p>No study sets yet.</p>
          <Link className="pixel-btn pixel-btn--gold" to="/create">
            Create your first study set
          </Link>
        </div>
      ) : null}

      {!loading && studySets.length > 0 && shownSets.length === 0 ? (
        <div className="empty-state pixel-panel">
          <p>No study sets match “{query.trim()}”.</p>
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost"
            onClick={() => setQuery('')}
          >
            Show all sets
          </button>
        </div>
      ) : null}

      {!loading && shownSets.length > 0 ? (
        <ul className="study-set-list">
          {shownSets.map((set, index) => {
            const edited = formatAgo(lastEdited(set))
            return (
              <li key={set.id} className="study-set-item px-round px-round--drop">
                <Link className="study-set-main" to={`/studysets/${set.id}`}>
                  <span className="study-set-icon" aria-hidden="true">
                    <BookIcon index={index} />
                  </span>
                  <div className="study-set-text">
                    <h2>{set.title}</h2>
                    <p>
                      {formatCount(set.cards.length, 'card')}
                      {set.subject ? ` · ${set.subject}` : ''}
                      {edited ? ` · Edited ${edited}` : ''}
                      {session ? (
                        <span
                          className={`visibility-badge visibility-${set.visibility ?? 'private'}`}
                        >
                          {visibilityLabel(set.visibility)}
                        </span>
                      ) : null}
                    </p>
                    {set.tags?.length ? (
                      <ul className="set-tags" aria-label="Tags">
                        {set.tags.map((tag) => (
                          <li key={tag} className="set-tag">
                            {tag}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </Link>
                <div className="item-actions">
                  {set.cards.length > 0 ? (
                    <Link
                      className="quiz-btn pixel-btn pixel-btn--ghost"
                      to={`/studysets/${set.id}/quiz`}
                      aria-label={`Practice quiz: ${set.title}`}
                    >
                      Quiz
                    </Link>
                  ) : null}
                  <Link
                    className="edit-btn pixel-btn pixel-btn--ghost"
                    to={`/studysets/${set.id}/edit`}
                    aria-label={`Edit ${set.title}`}
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="delete-btn pixel-btn pixel-btn--ghost"
                    aria-label={`Delete ${set.title}`}
                    onClick={(event) => handleDelete(event, set.id, set.title)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}
    </main>
  )
}

export default StudySetLibraryPage
