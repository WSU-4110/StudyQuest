import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FriendsSearch from '../components/FriendsSearch.jsx'
import { getDiscoverUrl } from './dashboard.js'

const MODES = [
  {
    id: 'sets',
    label: 'Study sets',
    placeholder: 'Search study sets…',
    description: 'Search public study sets',
  },
  {
    id: 'players',
    label: 'Players',
    placeholder: 'Search players by username…',
    description: 'Search players by username',
  },
]

// The search box at the top of the home page. Study sets opens the Discover
// page's results (an empty search shows every public set). Players lists
// matching usernames right here, with buttons to add them as friends.
function HomeSearch() {
  const navigate = useNavigate()
  const [modeId, setModeId] = useState('sets')
  const [text, setText] = useState('')
  const [playerSearch, setPlayerSearch] = useState(null)
  const mode = MODES.find((item) => item.id === modeId)

  function handleSubmit(event) {
    event.preventDefault()
    if (modeId === 'sets') {
      navigate(getDiscoverUrl(text))
      return
    }
    setPlayerSearch((previous) => ({ term: text.trim(), id: (previous?.id ?? 0) + 1 }))
  }

  function chooseMode(id) {
    setModeId(id)
    setPlayerSearch(null)
  }

  return (
    <div className="home-search-area">
      <div className="home-search-bar">
        <div className="home-search-modes" role="group" aria-label="Search for">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="home-search-mode px-round"
              aria-pressed={item.id === modeId}
              onClick={() => chooseMode(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form className="home-search" role="search" onSubmit={handleSubmit}>
          <label className="home-search-label" htmlFor="home-search">
            {mode.description}
          </label>
          <input
            id="home-search"
            type="search"
            className="home-search-input"
            placeholder={mode.placeholder}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button type="submit" className="home-search-button">
            Search
          </button>
        </form>
      </div>

      {modeId === 'players' && playerSearch && (
        <FriendsSearch search={playerSearch} onClose={() => setPlayerSearch(null)} />
      )}
    </div>
  )
}

export default HomeSearch
