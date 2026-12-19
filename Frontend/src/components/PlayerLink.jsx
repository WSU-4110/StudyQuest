import { Link } from 'react-router-dom'
import './PlayerLink.css'

function PlayerLink({ username, self = false, children }) {
  return (
    <Link
      className="player-link"
      to={self ? '/profile' : `/u/${encodeURIComponent(username)}`}
      aria-label={self ? 'View your profile' : `View @${username}'s profile`}
    >
      {children}
    </Link>
  )
}

export default PlayerLink
