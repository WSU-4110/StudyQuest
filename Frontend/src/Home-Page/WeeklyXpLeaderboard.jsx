import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from '../Study-Set-Page/StudySetContext.jsx'
import { supabase } from '../lib/supabaseClient.js'
import useProfilePictures from '../lib/useProfilePictures.js'
import ProfilePicture from '../components/ProfilePicture.jsx'
import PlayerLink from '../components/PlayerLink.jsx'
import TitledName from '../components/TitledName.jsx'
import './FriendsPanels.css'

function WeeklyXpLeaderboard({ className = '' }) {
  const { session } = useAuth()
  const { loading: profileLoading, isPersisted, error: profileError } = useStudySets()
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const pictures = useProfilePictures(entries.map((entry) => entry.userdata_id))

  useEffect(() => {
    if (!session || profileLoading || !isPersisted) {
      setEntries([])
      setLoading(Boolean(session && profileLoading))
      return
    }

    let active = true

    async function loadLeaderboard() {
      setLoading(true)
      setError('')

      try {
        const { data, error: requestError } = await supabase.rpc(
          'get_friends_weekly_xp',
        )
        if (requestError) throw requestError
        if (active) setEntries(data ?? [])
      } catch (loadError) {
        if (active) setError(loadError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadLeaderboard()
    window.addEventListener('studyquest:rewards-updated', loadLeaderboard)

    return () => {
      active = false
      window.removeEventListener('studyquest:rewards-updated', loadLeaderboard)
    }
  }, [session?.user?.id, profileLoading, isPersisted])

  return (
    <section
      className={`pixel-panel ${className} weekly-leaderboard-box`}
      aria-labelledby="weekly-leaderboard-heading"
    >
      <h3 id="weekly-leaderboard-heading">Friends Weekly XP</h3>
      <p className="weekly-leaderboard-period">XP earned in the last 7 days</p>

      {!session ? (
        <p>Log in to see the leaderboard.</p>
      ) : profileLoading || loading ? (
        <p role="status">Loading leaderboard...</p>
      ) : profileError ? (
        <p role="alert">Unable to load leaderboard: {profileError}</p>
      ) : error ? (
        <p role="alert">Unable to load leaderboard: {error}</p>
      ) : entries.length === 0 ? (
        <p>No leaderboard entries yet.</p>
      ) : (
        <>
          <ol className="weekly-leaderboard-list">
            {entries.map((entry, index) => (
              <li className="weekly-leaderboard-entry" key={entry.userdata_id}>
                <span className="weekly-leaderboard-rank">{index + 1}</span>
                <ProfilePicture
                  className="weekly-leaderboard-avatar"
                  avatar={pictures[entry.userdata_id]?.avatar}
                  equipped={pictures[entry.userdata_id]?.equipped}
                  name={entry.username}
                />
                <span className="weekly-leaderboard-details">
                  <span className="weekly-leaderboard-username">
                    <PlayerLink username={entry.username} self={entry.is_self}>
                      <TitledName
                        name={`@${entry.username}`}
                        title={pictures[entry.userdata_id]?.title}
                      />
                    </PlayerLink>
                    {entry.is_self && <span className="weekly-leaderboard-you">You</span>}
                  </span>
                  <span className="weekly-leaderboard-level">Level {entry.level}</span>
                </span>
                <span className="weekly-leaderboard-xp">
                  {Number(entry.weekly_xp)} XP
                </span>
              </li>
            ))}
          </ol>
          {entries.length === 1 && <p>Add friends to compete for weekly XP.</p>}
        </>
      )}
    </section>
  )
}

export default WeeklyXpLeaderboard
