import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import {
  getMyProfile,
  getPublicProfile,
  getProfilePublicStudySets,
} from '../services/profiles.js'
import {
  DEFAULT_TITLE,
  TOTAL_ACHIEVEMENTS,
  refreshMyAchievements,
  getProfileAchievements,
} from '../services/achievements.js'
import { getLevelProgress } from '../lib/levelProgress.js'
import useMyAvatar from '../lib/useMyAvatar.js'
import { getPage } from '../lib/paging.js'
import Pager from '../components/Pager.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import ProfileFriendActions from '../components/ProfileFriendActions.jsx'
import QuizResults from '../QuizResults-Page/results.jsx'
import Inventory from '../Inventory-Page/InventoryPage.jsx'


import quizIcon from '../assets/game-modes/race-book.svg'
import scoreIcon from '../assets/game-modes/dizzy-star.svg'
import streakIcon from '../assets/game-modes/rule-flame.svg'
import gamesIcon from '../assets/game-modes/rule-stairs.svg'

import './ProfilePage.css'

const ACHIEVEMENT_ICONS = {
  first_steps: quizIcon,
  quiz_enthusiast: quizIcon,
  quiz_master: quizIcon,
  game_beginner: gamesIcon,
  game_veteran: gamesIcon,
  on_a_roll: streakIcon,
  unstoppable: streakIcon,
  rising_star: scoreIcon,
  study_legend: scoreIcon,
  study_creator: quizIcon,
}

function formatCount(count, singular) {
  return `${count} ${count === 1 ? singular : `${singular}s`}`
}

export default function ProfilePage() {
  const { username } = useParams()
  const { session } = useAuth()
  const userId = session?.user?.id
  

  const [profile, setProfile] = useState(null)
  const [isOwnProfile, setIsOwnProfile] = useState(false)
  const [ownUserdataId, setOwnUserdataId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [publicStudySets, setPublicStudySets] = useState([])
  const [studySetsLoading, setStudySetsLoading] = useState(true)
  const [studySetsError, setStudySetsError] = useState('')

  const [achievements, setAchievements] = useState([])
  const [achievementsLoading, setAchievementsLoading] =
    useState(true)
  const [achievementsError, setAchievementsError] =
    useState('')
  const [achievementRefreshError, setAchievementRefreshError] =
    useState('')

  // The open tab lives in the address (?tab=results), so the old Results
  // and Inventory links, and the back button, land on the right tab.
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')

  // Your own avatar reloads when you equip something in the Inventory tab.
  const myAvatar = useMyAvatar()

  // Study sets show 4 at a time, with arrows for the rest.
  const [studySetPageIndex, setStudySetPageIndex] = useState(0)
  const studySetPage = getPage(publicStudySets, studySetPageIndex)

  // Achievements page the same way.
  const [achievementPageIndex, setAchievementPageIndex] = useState(0)
  const achievementPage = getPage(achievements, achievementPageIndex)

  useEffect(() => {
    let active = true

    async function loadStudySets(playerId) {
      try {
        const sets = await getProfilePublicStudySets(playerId)

        if (active) {
          setPublicStudySets(sets)
        }
      } catch (err) {
        if (active) {
          setStudySetsError(
            err.message || 'Failed to load public study sets.',
          )
        }
      } finally {
        if (active) {
          setStudySetsLoading(false)
        }
      }
    }

    async function loadAchievements(playerId, ownProfile) {
      try {
        // Only refresh achievements for the signed-in player.
        if (ownProfile) {
          try {
            await refreshMyAchievements()
          } catch (err) {
            if (active) {
              setAchievementRefreshError(
                err.message ||
                  'Failed to refresh achievements.',
              )
            }
          }
        }

        if (!active) return

        // Retrieve previously unlocked achievements.
        const earned = await getProfileAchievements(playerId)

        if (active) {
          setAchievements(earned)
        }
      } catch (err) {
        if (active) {
          setAchievementsError(
            err.message || 'Failed to load achievements.',
          )
        }
      } finally {
        if (active) {
          setAchievementsLoading(false)
        }
      }
    }

    async function loadProfile() {
      setLoading(true)
      setError('')
      setProfile(null)
      setOwnUserdataId(null)
      setIsOwnProfile(false)

      setPublicStudySets([])
      setStudySetPageIndex(0)
      setAchievementPageIndex(0)
      setStudySetsLoading(true)
      setStudySetsError('')

      setAchievements([])
      setAchievementsLoading(true)
      setAchievementsError('')
      setAchievementRefreshError('')

      try {
        const myProfile = await getMyProfile()

        const data = username
          ? await getPublicProfile(username)
          : myProfile

        if (!active) return

        const ownProfile =
          data.user_id === myProfile.user_id

        setProfile(data)
        setOwnUserdataId(myProfile.userdata_id)
        setIsOwnProfile(ownProfile)
        setLoading(false)

        // Load independent profile sections concurrently.
        await Promise.all([
          loadStudySets(data.user_id),
          loadAchievements(data.user_id, ownProfile),
        ])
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

  const achievementPercent = Math.min(
    100,
    Math.round(
      (achievements.length / TOTAL_ACHIEVEMENTS) * 100
    )
  )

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

  const tabs = [
    {
      key: 'achievements',
      label: 'Achievements',
      count: achievementsLoading
        ? null
        : `${achievements.length}/${TOTAL_ACHIEVEMENTS}`,
    },
    {
      key: 'sets',
      label: 'Study Sets',
      count: studySetsLoading ? null : publicStudySets.length,
    },
    // Only you can see your game results and items.
    ...(isOwnProfile
      ? [
          { key: 'results', label: 'Results', count: null },
          { key: 'inventory', label: 'Inventory', count: null },
        ]
      : []),
  ]

  const activeTab = tabs.some((tab) => tab.key === requestedTab)
    ? requestedTab
    : 'achievements'

  function setActiveTab(key) {
    setSearchParams(key === 'achievements' ? {} : { tab: key }, {
      replace: true,
    })
  }

  // Your own profile shows what you have on right now, so equipping in the
  // Inventory tab updates it straight away. Until that has loaded, the
  // profile's saved look is shown.
  const cardAvatar = isOwnProfile && myAvatar.ready
    ? { avatar: myAvatar.avatar, equipped: myAvatar.equipped }
    : { avatar: profile.avatar ?? {}, equipped: profile.equipped ?? {} }

  // Left and right arrows move between the tabs, like a native tab strip.
  function handleTabKeyDown(event) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const index = tabs.findIndex((tab) => tab.key === activeTab)
    const next = tabs[(index + step + tabs.length) % tabs.length].key
    setActiveTab(next)
    document.getElementById(`profile-tab-${next}`)?.focus()
  }

  return (
    <div className="profile-page profile-view">
      {/* The navbar already says where you are; screen readers still get it. */}
      <h1 className="sr-only">
        {isOwnProfile ? 'My Profile' : 'Player Profile'}
      </h1>

      <div className="profile-layout">
        {/* Left: who the player is, their level and their numbers. */}
        <aside className="profile-card px-round px-round--drop">
          <div className="profile-card-top">
            <div className="profile-avatar px-round">
              <PixelAvatar
                avatar={cardAvatar.avatar}
                equipped={cardAvatar.equipped}
                size={96}
              />
            </div>

            <div className="profile-information">
              <h2>{profile.username}</h2>

              <p className="profile-title">
                {profile.title || DEFAULT_TITLE}
              </p>

              <p className="profile-join-date">
                Joined {joinDate}
              </p>

              
              {isOwnProfile && (
                <>
                  <Link
                    to="/profile/edit"
                    className="pixel-btn pixel-btn--gold profile-edit-link"
                  >
                    Edit Profile
                  </Link>
                  <Link
                    to="/avatar"
                    className="pixel-btn pixel-btn--ghost profile-edit-link"
                  >
                    Edit Avatar
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="profile-xp">
            <div className="profile-xp-details">
              <span className="profile-level">
                Level {profile.level}
              </span>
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

            <p className="profile-xp-total">
              {profile.xp.toLocaleString()} total XP
            </p>
          </div>

          <p className="profile-bio">
            {profile.bio || 'No bio yet.'}
          </p>

          {!isOwnProfile && (
            <ProfileFriendActions
              key={`${ownUserdataId}-${profile.userdata_id}`}
              ownUserdataId={ownUserdataId}
              otherUserdataId={profile.userdata_id}
            />
          )}

          <h3 id="profile-statistics-heading" className="sr-only">
            Stats
          </h3>

          <ul
            className="profile-statistics-grid"
            aria-labelledby="profile-statistics-heading"
          >
            {statistics.map((stat) => (
              <li
                key={stat.key}
                className={`profile-stat-tile profile-stat-tile--${stat.key} px-round`}
              >
                <img
                  className="profile-stat-icon pixel-art"
                  src={stat.icon}
                  alt=""
                />

                <span className="profile-stat-text">
                  <span className="profile-stat-value">
                    {stat.value}
                  </span>

                  <span className="profile-stat-label">
                    {stat.label}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </aside>

        {/* Right: achievements and study sets, one tab at a time. */}
        <div className="profile-main">
          <div
            className="profile-tabs"
            role="tablist"
            aria-label="Profile sections"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                id={`profile-tab-${tab.key}`}
                type="button"
                role="tab"
                className="profile-tab px-round px-round--raise"
                aria-selected={activeTab === tab.key}
                aria-controls={`profile-panel-${tab.key}`}
                tabIndex={activeTab === tab.key ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={handleTabKeyDown}
              >
                {tab.label}
                {tab.count !== null && (
                  <span className="profile-tab-count">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <section
            id="profile-panel-achievements"
            className="profile-section profile-panel px-round px-round--drop"
            role="tabpanel"
            aria-labelledby="profile-tab-achievements"
            aria-busy={achievementsLoading}
            hidden={activeTab !== 'achievements'}
          >
            {achievementRefreshError && (
              <p
                className="profile-achievements-error px-round"
                role="alert"
              >
                Achievement progress could not be refreshed.
                Previously unlocked achievements may still be shown.
                {' '}
                {achievementRefreshError}
              </p>
            )}

            {achievementsLoading ? (
              <p
                className="profile-achievements-message"
                role="status"
              >
                Loading achievements...
              </p>
            ) : achievementsError ? (
              <p
                className="profile-achievements-error px-round"
                role="alert"
              >
                {achievementsError}
              </p>
            ) : (
              <>
                <div className="profile-achievements-progress">
                  <div className="profile-achievements-details">
                    <span>
                      {achievements.length} of {TOTAL_ACHIEVEMENTS}
                      {' '}achievements unlocked
                    </span>

                    <span>{achievementPercent}%</span>
                  </div>

                  <div
                    className="pixel-progress profile-achievements-bar"
                    role="progressbar"
                    aria-label="Achievement completion"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={achievementPercent}
                  >
                    <span
                      style={{
                        width: `${achievementPercent}%`,
                      }}
                    />
                  </div>
                </div>

                {achievements.length === 0 ? (
                  <div className="profile-achievements-empty px-clip">
                    <p>
                      {isOwnProfile
                        ? 'You have not unlocked any achievements yet.'
                        : 'This player has not unlocked any achievements yet.'}
                    </p>

                    {isOwnProfile && (
                      <p>
                        Complete quizzes, play games, level up,
                        and create study sets to earn achievements.
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <ul className="profile-achievements-grid">
                      {achievementPage.items.map((achievement) => (
                        <li
                          key={achievement.achievement_id}
                          className="profile-achievement-card px-round"
                        >
                          <img
                            className="profile-achievement-icon pixel-art"
                            src={
                              ACHIEVEMENT_ICONS[
                                achievement.achievement_id
                              ] ?? scoreIcon
                            }
                            alt=""
                          />

                          <div className="profile-achievement-text">
                            <h3>{achievement.name}</h3>

                            <p className="profile-achievement-description">
                              {achievement.description}
                            </p>

                            <p className="profile-achievement-meta">
                              <span className="profile-achievement-title">
                                Title: {achievement.title}
                              </span>
                              {' \u00B7 '}
                              {new Date(
                                achievement.unlocked_at
                              ).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <Pager
                      label="Achievements"
                      page={achievementPage.page}
                      pageCount={achievementPage.pageCount}
                      onChange={setAchievementPageIndex}
                    />
                  </>
                )}
              </>
            )}
          </section>

          <section
            id="profile-panel-sets"
            className="profile-section profile-panel px-round px-round--drop"
            role="tabpanel"
            aria-labelledby="profile-tab-sets"
            aria-busy={studySetsLoading}
            hidden={activeTab !== 'sets'}
          >
            {studySetsLoading ? (
              <p className="profile-study-sets-message" role="status">
                Loading public study sets...
              </p>
            ) : studySetsError ? (
              <p className="profile-study-sets-error px-round" role="alert">
                {studySetsError}
              </p>
            ) : publicStudySets.length === 0 ? (
              <div className="profile-study-sets-empty px-clip">
                <p>
                  {isOwnProfile
                    ? 'You have no public study sets yet.'
                    : 'This player has no public study sets yet.'}
                </p>

                {isOwnProfile && (
                  <Link
                    to="/studysets"
                    className="pixel-btn"
                  >
                    My Study Sets
                  </Link>
                )}
              </div>
            ) : (
              <>
                <ul className="profile-study-sets-grid">
                  {studySetPage.items.map((set) => (
                    <li key={set.id}>
                      <Link
                        to={`/discover/${set.id}`}
                        className="profile-study-set-card px-round"
                      >
                        <h3>{set.title}</h3>

                        <p className="profile-study-set-meta">
                          {set.subject && `${set.subject} \u00B7 `}
                          {formatCount(set.questionCount, 'question')}
                          {' \u00B7 '}
                          {formatCount(set.playCount, 'play')}
                        </p>

                        {set.tags.length > 0 && (
                          <ul
                            className="profile-study-set-tags"
                            aria-label="Tags"
                          >
                            {set.tags.map((tag, index) => (
                              <li key={`${tag}-${index}`} className="px-round">
                                {tag}
                              </li>
                            ))}
                          </ul>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>

                <Pager
                  label="Study sets"
                  page={studySetPage.page}
                  pageCount={studySetPage.pageCount}
                  onChange={setStudySetPageIndex}
                />
              </>
            )}
          </section>

          {/* These two load only when opened. */}
          {activeTab === 'results' && (
            <section
              id="profile-panel-results"
              className="profile-section profile-panel px-round px-round--drop"
              role="tabpanel"
              aria-labelledby="profile-tab-results"
            >
              <QuizResults />
            </section>
          )}

          {activeTab === 'inventory' && (
            <section
              id="profile-panel-inventory"
              className="profile-section profile-panel px-round px-round--drop"
              role="tabpanel"
              aria-labelledby="profile-tab-inventory"
            >
              <Inventory />
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
