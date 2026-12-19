import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from '../Study-Set-Page/StudySetContext.jsx'
import { supabase } from '../lib/supabaseClient.js'
import useProfilePictures from '../lib/useProfilePictures.js'
import ProfilePicture from '../components/ProfilePicture.jsx'
import PlayerLink from '../components/PlayerLink.jsx'
import TitledName from '../components/TitledName.jsx'
import './FriendsPanels.css'

function formatLastStudied(value) {
  if (!value) return 'No study activity yet'

  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return 'Study time unavailable'

  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000))
  if (elapsedMinutes < 1) return 'Last studied just now'
  if (elapsedMinutes < 60) return `Last studied ${elapsedMinutes}m ago`

  const elapsedHours = Math.floor(elapsedMinutes / 60)
  if (elapsedHours < 24) return `Last studied ${elapsedHours}h ago`

  const elapsedDays = Math.floor(elapsedHours / 24)
  if (elapsedDays < 7) return `Last studied ${elapsedDays}d ago`

  return `Last studied ${new Date(timestamp).toLocaleDateString()}`
}

function FriendsList({ className = '' }) {
  const { session } = useAuth()
  const { loading: profileLoading, isPersisted, error: profileError } = useStudySets()
  const [friends, setFriends] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const pictures = useProfilePictures(friends.map((friend) => friend.other_userdata_id))

  useEffect(() => {
    if (!session || profileLoading || !isPersisted) {
      setFriends([])
      setLoading(Boolean(session && profileLoading))
      return
    }

    let active = true
    setLoading(true)
    setError('')

    async function loadFriends() {
      try {
        const { data, error: requestError } = await supabase.rpc(
          'get_my_friends_activity',
        )
        if (requestError) throw requestError
        if (active) setFriends(data ?? [])
      } catch (loadError) {
        if (active) setError(loadError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadFriends()

    return () => {
      active = false
    }
  }, [session?.user?.id, profileLoading, isPersisted])

  return (
    <section className={`pixel-panel ${className} friends-list`} aria-labelledby="friends-list-heading">
      <h3 id="friends-list-heading">Friends</h3>

      {!session ? (
        <p>Log in to see your friends.</p>
      ) : profileLoading || loading ? (
        <p role="status">Loading friends...</p>
      ) : profileError ? (
        <p role="alert">Unable to load friends: {profileError}</p>
      ) : error ? (
        <p role="alert">Unable to load friends: {error}</p>
      ) : friends.length === 0 ? (
        <p>You don&apos;t have any friends yet.</p>
      ) : (
        <ul className="friends-list-items">
          {friends.map((friend) => (
            <li className="friends-list-item" key={friend.other_userdata_id}>
              <ProfilePicture
                className="friends-list-avatar"
                avatar={pictures[friend.other_userdata_id]?.avatar}
                equipped={pictures[friend.other_userdata_id]?.equipped}
                name={friend.username}
              />
              <span className="friends-list-details">
                <span className="friends-list-username">
                  <PlayerLink username={friend.username}>
                    <TitledName
                      name={`@${friend.username}`}
                      title={pictures[friend.other_userdata_id]?.title}
                    />
                  </PlayerLink>
                </span>
                <span className="friends-list-last-studied">
                  {formatLastStudied(friend.last_studied_at)}
                </span>
              </span>
              <span className="friends-list-level">Lvl {friend.level}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default FriendsList
