import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from './StudySetContext.jsx'
import { useState } from 'react'
import { visibilityLabel } from '../lib/studySets.js'
import BookIcon from './BookIcon.jsx'
import './StudySetLibraryPage.css'

function StudySetLibraryPage() {
  const { session } = useAuth()
  const { studySets, removeStudySet, loading, error, isPersisted } =
    useStudySets()

  const [searchText, setSearchText] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const filterSets = studySets.filter((set) =>
    set.title.toLowerCase().includes(searchTerm.trim().toLowerCase())
  )
  function handleSearch() {
    setSearchTerm(searchText)
  }
  function handleClear() {
    setSearchText('')
    setSearchTerm('')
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
      
      <div className="search-container">
        <input
          type="text"
          aria-label="Search study sets"
          placeholder="Search study sets…"
          className="search-input px-round"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => { 
            if (e.key === 'Enter') handleSearch() }}
        />
        <button className="searchbar-button pixel-btn" onClick={handleSearch}>
          Search
        </button>
        {searchTerm || searchText ? (
          <button className="searchbar-button pixel-btn pixel-btn--ghost" onClick={handleClear}>
            Clear
          </button>
        ) : null}
      </div>

    

      {!loading && studySets.length === 0 ? (
        <div className="empty-state pixel-panel">
          <p>No study sets yet.</p>
          <Link className="pixel-btn pixel-btn--gold" to="/create">
            Create your first study set
          </Link>
        </div>
      ) : null}

      {!loading && studySets.length > 0 && filterSets.length === 0 ? (
        <div className="empty-state pixel-panel">
          <p>No study sets match your search.</p>
        </div>
      ) : null}

      {!loading && studySets.length > 0 ? (
        <ul className="study-set-list">
          {filterSets.map((set, index) => (
            <li key={set.id} className="study-set-item px-round px-round--drop">
              <Link className="study-set-main" to={`/studysets/${set.id}`}>
                <span className="study-set-icon" aria-hidden="true">
                  <BookIcon index={index} />
                </span>
                <div className="study-set-text">
                  <h2>{set.title}</h2>
                  <p>
                    {set.cards.length}{' '}
                    {set.cards.length === 1 ? 'card' : 'cards'}
                    {set.subject ? ` · ${set.subject}` : ''}
                    {session ? (
                      <span
                        className={`visibility-badge visibility-${set.visibility ?? 'private'}`}
                      >
                        {visibilityLabel(set.visibility)}
                      </span>
                    ) : null}
                  </p>
                </div>
              </Link>
              <div className="item-actions">
                <Link className="edit-btn pixel-btn pixel-btn--ghost" to={`/studysets/${set.id}/edit`}>
                  Edit
                </Link>
                <button
                  type="button"
                  className="delete-btn pixel-btn pixel-btn--ghost"
                  onClick={(event) => handleDelete(event, set.id, set.title)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  )
}

export default StudySetLibraryPage
