
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { getPlayerRewards } from '../services/rewards.js'
import { getLevelProgress } from '../lib/levelProgress.js'
import { isMuted, isSoundPage, playSound, setMuted } from '../lib/sound.js'
import { SIGNED_IN_HOME, SIGNED_OUT_HOME } from './RouteGuards.jsx'
import coinIcon from '../assets/game-modes/coin.svg'
import FriendNotifications from './FriendNotifications.jsx'
import FriendsSearch from './FriendsSearch.jsx'
<<<<<<< HEAD
=======
import PixelAvatar from './PixelAvatar.jsx'
import useMyAvatar from '../lib/useMyAvatar.js'
import './Navbar.css'
>>>>>>> 56af153745e881a9659977a677e1bf5a94b13b06

const MENU_ID = 'sq-nav-menu'

function navLinkClass({ isActive }) {
  return isActive ? 'sq-nav-link active' : 'sq-nav-link'
}

function SpeakerIcon({ muted }) {
  return (
<<<<<<< HEAD
    <nav className="app-nav" aria-label="Main">
      <Link className="app-nav-brand" to="/">
        StudyQuest
      </Link>

      <div className="app-nav-right">
        <FriendNotifications />
        <FriendsSearch />
        {session && rewards && (
          <div className="nav-rewards">
            <div className="nav-xp">
              <div className="nav-xp-label">
                <span>LVL {level}</span>
                <span>{currentLevelXp}/{XP_PER_LEVEL} XP</span>
              </div>

              <div
                className="nav-xp-track"
                role="progressbar"
                aria-label="Progress to next level"
                aria-valuenow={currentLevelXp}
                aria-valuemin={0}
                aria-valuemax={XP_PER_LEVEL}
              >
                <div
                  className="nav-xp-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="nav-coins" title="Your coins">
              <img src={coinIcon} alt="" />
              <span>{rewards.currency}</span>
            </div>
          </div>
        )}

        <NavLink to="/studysets" end>
          Library
        </NavLink>
        <NavLink to="/create">Create</NavLink>
        <NavLink to="/quiz-results">Quiz Results</NavLink>

        {loading ? null : session ? (
          <button
            type="button"
            className="app-nav-button"
            onClick={signOut}
          >
            Sign out
          </button>
        ) : (
          <Link className="app-nav-button" to="/login">
            Login
          </Link>
        )}

      </div>
    </nav>
=======
    <svg
      viewBox="0 0 12 12"
      width="22"
      height="22"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d="M0 4h2v4H0zM2 3h1v6H2zM3 2h1v8H3zM4 1h1v10H4z" />
      {muted ? (
        <path d="M7 4h1v1H7zM8 5h1v1H8zM9 6h1v1H9zM10 7h1v1h-1zM10 4h1v1h-1zM9 5h1v1H9zM8 6h1v1H8zM7 7h1v1H7z" />
      ) : (
        <path d="M7 4h1v4H7zM9 2h1v1H9zM10 3h1v6h-1zM9 9h1v1H9z" />
      )}
    </svg>
>>>>>>> 56af153745e881a9659977a677e1bf5a94b13b06
  )
}

function Navbar() {
  const { session, loading, signOut } = useAuth()
  const { pathname } = useLocation()
  const { avatar, equipped } = useMyAvatar()
  const userId = session?.user?.id ?? null

  // Rewards are stored with the user they belong to, so another account's
  // XP is never shown after switching users.
  const [loadedRewards, setLoadedRewards] = useState({ userId: null, data: null })
  const rewards = loadedRewards.userId === userId ? loadedRewards.data : null

  // The page the phone menu was opened on. Changing pages closes it.
  const [menuOpenedAt, setMenuOpenedAt] = useState(null)
  const menuOpen = menuOpenedAt === pathname
  const setMenuOpen = (open) => setMenuOpenedAt(open ? pathname : null)

  const [muted, setMutedState] = useState(isMuted)
  const hasSound = isSoundPage(pathname)

  function toggleSound() {
    setMuted(!muted)
    setMutedState(!muted)
    // Confirms that sound is back.
    if (muted) playSound('click')
  }

  useEffect(() => {
    if (loading || !userId) return

    let active = true

    async function loadRewards() {
      try {
        const data = await getPlayerRewards()
        if (active) setLoadedRewards({ userId, data })
      } catch (error) {
        console.error('Failed to load navbar rewards:', error)
      }
    }

    loadRewards()

    // Refresh the navbar whenever XP or coins are awarded.
    window.addEventListener('studyquest:rewards-updated', loadRewards)

    return () => {
      active = false
      window.removeEventListener('studyquest:rewards-updated', loadRewards)
    }
  }, [userId, loading])

  useEffect(() => {
    if (!menuOpen) return

    function closeOnEscape(event) {
      if (event.key === 'Escape') setMenuOpenedAt(null)
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  const homePath = session ? SIGNED_IN_HOME : SIGNED_OUT_HOME
  const links = [
    { to: homePath, label: 'Home', end: true },
    { to: '/studysets', label: 'Library', end: true },
    { to: '/discover', label: 'Discover' },
    { to: '/create', label: 'Create' },
    { to: '/quiz-results', label: 'Results' },
    { to: '/shop', label: 'Shop' },
    ...(session ? [{ to: '/profile', label: 'Profile' }] : []),
  ]

  const level = rewards?.level ?? 1
  const xpProgress = getLevelProgress(rewards?.xp ?? 0)
  const showStats = Boolean(session && rewards)

  function renderLinks(listClass) {
    return (
      <ul className={listClass}>
        {links.map((link) => (
          <li key={link.label}>
            <NavLink to={link.to} end={link.end} className={navLinkClass}>
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    )
  }

  function renderXpBar(className) {
    return (
      <div
        className={`pixel-progress ${className}`}
        role="progressbar"
        aria-label={`Level ${level} progress`}
        aria-valuenow={xpProgress.current}
        aria-valuemin={0}
        aria-valuemax={xpProgress.needed}
      >
        <span style={{ width: `${xpProgress.percent}%` }} />
      </div>
    )
  }

  function renderAccountButton() {
    if (loading) return null

    return session ? (
      <button
        type="button"
        className="pixel-btn pixel-btn--ghost"
        data-sound="menu-close"
        onClick={signOut}
      >
        Sign out
      </button>
    ) : (
      <Link className="pixel-btn pixel-btn--gold" to="/login">
        Log in
      </Link>
    )
  }

  return (
    <header className="sq-nav-shell">
      <nav className="sq-nav" aria-label="Main">
        {/* The logo opens the public home page, even when signed in. */}
        <Link
          className="sq-nav-brand"
          to={SIGNED_OUT_HOME}
          state={{ showLanding: true }}
        >
          StudyQuest
        </Link>

        {renderLinks('sq-nav-links')}

        <div className="sq-nav-right">
          <FriendNotifications />
          <FriendsSearch />

          {session && (
            <Link
              className="sq-nav-avatar"
              to="/profile"
              aria-label="Open your profile"
              title="Your profile"
            >
              <PixelAvatar avatar={avatar} equipped={equipped} size={32} />
            </Link>
          )}

          {showStats && (
            <div className="sq-nav-stats">
              <div
                className="sq-nav-level"
                title={`${xpProgress.current}/${xpProgress.needed} XP to the next level`}
              >
                <span className="sq-nav-level-label">LV {level}</span>
                {renderXpBar('sq-nav-xp')}
              </div>

              <div className="sq-nav-coins" title="Your coins">
                <img className="pixel-art" src={coinIcon} alt="" />
                <span>{rewards.currency}</span>
                <span className="sr-only"> coins</span>
              </div>
            </div>
          )}

          {hasSound && (
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost pixel-btn--icon sq-nav-sound"
              aria-label="Mute sounds"
              aria-pressed={muted}
              title={muted ? 'Sound is off' : 'Sound is on'}
              data-sound="none"
              onClick={toggleSound}
            >
              <SpeakerIcon muted={muted} />
            </button>
          )}

          <div className="sq-nav-account">{renderAccountButton()}</div>

          <button
            type="button"
            className="sq-nav-toggle"
            aria-expanded={menuOpen}
            aria-controls={MENU_ID}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            data-sound={menuOpen ? 'menu-close' : 'menu-open'}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span className="sq-nav-toggle-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </nav>

      {/* Phone and tablet menu. Hidden on wide screens by CSS. */}
      <div id={MENU_ID} className="sq-nav-menu" hidden={!menuOpen}>
        {showStats && (
          <div className="sq-nav-menu-level">
            <span className="sq-nav-level-label">LV {level}</span>
            {renderXpBar('sq-nav-menu-xp')}
            <span>
              {xpProgress.current}/{xpProgress.needed} XP
            </span>
          </div>
        )}

        {renderLinks('sq-nav-menu-links')}

        {hasSound && (
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost sq-nav-menu-sound"
            aria-label="Mute sounds"
            aria-pressed={muted}
            data-sound="none"
            onClick={toggleSound}
          >
            <SpeakerIcon muted={muted} />
            Sound {muted ? 'off' : 'on'}
          </button>
        )}

        <div className="sq-nav-menu-account">{renderAccountButton()}</div>
      </div>
    </header>
  )
}

export default Navbar
