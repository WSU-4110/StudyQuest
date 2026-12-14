import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  DISCOVER_SORTS,
  discoverStudySets,
  formatCount,
} from '../lib/studySets.js'
import BookIcon from '../Study-Set-Page/BookIcon.jsx'
import './Discover.css'

const PAGE_SIZE = 24

function readSort(value) {
  return DISCOVER_SORTS.some((option) => option.value === value)
    ? value
    : 'newest'
}

function SetTags({ tags }) {
  if (!tags?.length) return null
  return (
    <ul className="discover-tags" aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag}>{tag}</li>
      ))}
    </ul>
  )
}

function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const sort = readSort(searchParams.get('sort'))

  const [searchText, setSearchText] = useState(query)
  const [results, setResults] = useState({ key: null, sets: [], done: false })
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')

  const resultsKey = `${sort}|${query}`

  useEffect(() => {
    setSearchText(query)
  }, [query])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    discoverStudySets({ query, sort, limit: PAGE_SIZE, offset: 0 })
      .then((sets) => {
        if (!active) return
        setResults({
          key: resultsKey,
          sets,
          done: sets.length < PAGE_SIZE,
        })
      })
      .catch((err) => {
        if (!active) return
        setResults({ key: resultsKey, sets: [], done: true })
        setError(err.message ?? 'Could not load study sets.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [query, sort, resultsKey])

  function updateParams(next) {
    const params = {}
    const nextQuery = (next.q ?? query).trim()
    const nextSort = next.sort ?? sort
    if (nextQuery) params.q = nextQuery
    if (nextSort !== 'newest') params.sort = nextSort
    setSearchParams(params)
  }

  function handleSubmit(event) {
    event.preventDefault()
    updateParams({ q: searchText })
  }

  function handleClear() {
    setSearchText('')
    updateParams({ q: '' })
  }

  async function handleLoadMore() {
    setLoadingMore(true)
    setError('')
    try {
      const more = await discoverStudySets({
        query,
        sort,
        limit: PAGE_SIZE,
        offset: results.sets.length,
      })
      setResults((prev) => ({
        key: prev.key,
        sets: [
          ...prev.sets,
          ...more.filter((set) => !prev.sets.some((s) => s.id === set.id)),
        ],
        done: more.length < PAGE_SIZE,
      }))
    } catch (err) {
      setError(err.message ?? 'Could not load more study sets.')
    } finally {
      setLoadingMore(false)
    }
  }

  const sets = results.key === resultsKey ? results.sets : []
  const showEmpty = !loading && !error && results.key === resultsKey && sets.length === 0

  return (
    <main className="discover-page">
      <div className="discover-header">
        <h1 className="pixel-heading">Discover</h1>
        <p>Find study sets other players have made public.</p>
      </div>

      <form className="discover-controls" role="search" onSubmit={handleSubmit}>
        <label className="discover-visually-hidden" htmlFor="discover-search">
          Search public study sets
        </label>
        <input
          id="discover-search"
          type="search"
          className="discover-search-input px-round"
          placeholder="Search by title, subject or tag…"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="discover-button pixel-btn">
          Search
        </button>
        {query || searchText ? (
          <button
            type="button"
            className="discover-button pixel-btn pixel-btn--ghost"
            onClick={handleClear}
          >
            Clear
          </button>
        ) : null}
        <label className="discover-sort">
          <span>Sort by</span>
          <select
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
          >
            {DISCOVER_SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </form>

      {error ? <p className="discover-error">{error}</p> : null}
      {loading ? <p className="discover-note">Searching study sets…</p> : null}

      {showEmpty ? (
        <div className="empty-state pixel-panel">
          <p>
            {query
              ? `No public study sets match "${query}".`
              : 'No public study sets yet.'}
          </p>
          <Link className="pixel-btn pixel-btn--gold" to="/create">
            Make one of yours public
          </Link>
        </div>
      ) : null}

      {sets.length > 0 ? (
        <ul className="discover-list">
          {sets.map((set, index) => (
            <li key={set.id}>
              <Link
                className="discover-card px-round px-round--drop"
                to={`/discover/${set.id}`}
              >
                <span className="discover-book" aria-hidden="true">
                  <BookIcon index={index} />
                </span>
                <div className="discover-card-text">
                  <h2>{set.title}</h2>
                  {set.subject ? (
                    <p className="discover-subject">{set.subject}</p>
                  ) : null}
                  <p className="discover-meta">
                    By {set.creator} · {formatCount(set.questionCount, 'question')} ·{' '}
                    {formatCount(set.playCount, 'play')}
                  </p>
                  <SetTags tags={set.tags} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {sets.length > 0 && !results.done ? (
        <div className="discover-more">
          <button
            type="button"
            className="discover-button pixel-btn pixel-btn--ghost"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        </div>
      ) : null}
    </main>
  )
}

export default DiscoverPage
