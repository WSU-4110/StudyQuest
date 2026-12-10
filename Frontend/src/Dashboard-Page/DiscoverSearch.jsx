import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDiscoverUrl } from './dashboard.js'

// Searches public study sets: sends the player to the Discover page's results.
// An empty search opens Discover with every public set.
function DiscoverSearch() {
  const navigate = useNavigate()
  const [text, setText] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    navigate(getDiscoverUrl(text))
  }

  return (
    <form className="home-search" role="search" onSubmit={handleSubmit}>
      <label className="home-search-label" htmlFor="home-search">
        Search public study sets
      </label>
      <input
        id="home-search"
        type="search"
        className="home-search-input"
        placeholder="Search study sets…"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className="home-search-button">
        Search
      </button>
    </form>
  )
}

export default DiscoverSearch
