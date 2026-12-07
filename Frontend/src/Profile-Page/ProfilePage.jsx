
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { getMyProfile, getPublicProfile } from '../services/profiles.js'
import { getLevelProgress } from '../lib/levelProgress.js'
import PixelAvatar from '../components/PixelAvatar.jsx'

import quizIcon from '../assets/game-modes/race-book.svg'
import scoreIcon from '../assets/game-modes/dizzy-star.svg'
import streakIcon from '../assets/game-modes/rule-flame.svg'
import gamesIcon from '../assets/game-modes/rule-stairs.svg'

import './ProfilePage.css'

export default function ProfilePage() {
  const { username } = useParams()
  const { session } = useAuth()
  const userId = session?.user?.id

  const [profile, setProfile] = useState(null)
  const [isOwnProfile, setIsOwnProfile] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfile() {
      setLoading(true)
      setError('')
      setProfile(null)

      try {
        const myProfile = await getMyProfile()

        const data = username
          ? await getPublicProfile(username)
          : myProfile

        if (active) {
          setProfile(data)
          setIsOwnProfile(data.user_id === myProfile.user_id)
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load profile.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [username, userId])

  if (loading) {
    return (
      <div className="profile-page">
        <p>Loading profile...</p>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="profile-page">
        <h1>Profile unavailable</h1>
        <p role="alert">{error || 'Profile not found.'}</p>
        <Link to="/home">Return home</Link>
      </div>
    )
  }

  const xpProgress = getLevelProgress(profile.xp)

  const joinDate = new Date(profile.joined_at).toLocaleDateString(
    'en-US',
    {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    },
  )

  const statistics = [
    {
      key: 'quizzes',
      label: 'Quizzes Taken',
      value: profile.quizzes_taken ?? 0,
      icon: quizIcon,
    },
    {
      key: 'average',
      label: 'Average Score',
      value:
        profile.average_score == null
          ? 'N/A'
          : `${profile.average_score}%`,
      icon: scoreIcon,
    },
    {
      key: 'streak',
      label: 'Best Streak',
      value: profile.best_streak ?? 'N/A',
      icon: streakIcon,
    },
    {
      key: 'games',
      label: 'Games Played',
      value: profile.games_played ?? 0,
      icon: gamesIcon,
    },
  ]

  return (
    <div className="profile-page">
      <h1>{isOwnProfile ? 'My Profile' : 'Player Profile'}</h1>

      <section className="profile-header">
        <div className="profile-avatar">
          <PixelAvatar
            equipped={profile.equipped ?? {}}
            size={128}
          />
        </div>

        <div className="profile-information">
          <h2>{profile.username}</h2>

          <p className="profile-level">
            Level {profile.level}
          </p>

          <p className="profile-join-date">
            Joined {joinDate}
          </p>

          <p className="profile-bio">
            {profile.bio || 'No bio yet.'}
          </p>

          {isOwnProfile && (
            <Link
              to="/profile/edit"
              className="pixel-btn pixel-btn--gold"
            >
              Edit Profile
            </Link>
          )}
        </div>
      </section>

      <section className="profile-section">
        <h2>Experience</h2>

        <div className="profile-xp-details">
          <span>Level {profile.level}</span>
          <span>
            {xpProgress.current} / {xpProgress.needed} XP
          </span>
        </div>

        <div
          className="pixel-progress profile-xp-bar"
          role="progressbar"
          aria-label="Level progress"
          aria-valuemin={0}
          aria-valuemax={xpProgress.needed}
          aria-valuenow={xpProgress.current}
        >
          <span style={{ width: `${xpProgress.percent}%` }} />
        </div>

        <p>Total XP: {profile.xp.toLocaleString()}</p>
      </section>

      <section
        className="profile-section"
        aria-labelledby="profile-statistics-heading"
      >
        <h2 id="profile-statistics-heading">
          Player Statistics
        </h2>

        <ul className="profile-statistics-grid">
          {statistics.map((stat) => (
            <li
              key={stat.key}
              className={`profile-stat-tile profile-stat-tile--${stat.key}`}
            >
              <img
                className="profile-stat-icon pixel-art"
                src={stat.icon}
                alt=""
              />

              <span className="profile-stat-value">
                {stat.value}
              </span>

              <span className="profile-stat-label">
                {stat.label}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}