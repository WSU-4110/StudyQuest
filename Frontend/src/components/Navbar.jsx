import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { getPlayerRewards } from '../services/rewards.js'
import { getLevelProgress } from '../lib/levelProgress.js'
import { SIGNED_IN_HOME, SIGNED_OUT_HOME } from './RouteGuards.jsx'
import coinIcon from '../assets/game-modes/coin.svg'
import FriendNotifications from './FriendNotifications.jsx'
import './Navbar.css'

const MENU_ID = 'sq-nav-menu'

function navLinkClass({ isActive }) {
  const base = 'sq-nav-link px-round px-round--raise'
  return isActive ? `${base} active` : base
}

function Navbar() {
  const { session, loading, signOut } = useAuth()
  const { pathname } = useLocation()
  const userId = session?.user?.id ?? null

  // Rewards are stored with the user they belong to, so another account's
  // XP is never shown after switching users.
  const [loadedRewards, setLoadedRewards] = useState({ userId: null, data: null })
  const rewards = loadedRewards.userId === userId ? loadedRewards.data : null

  // The page the phone menu was opened on. Changing pages closes it.
  const [menuOpenedAt, setMenuOpenedAt] = useState(null)
  const menuOpen = menuOpenedAt === pathname
  const setMenuOpen = (open) => setMenuOpenedAt(open ? pathname : null)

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
    ...(session
      ? [
          { to: '/studysets', label: 'Library', end: true },
          { to: '/shop', label: 'Shop' },
          { to: '/profile', label: 'Profile' },
        ]
      : []),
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
          {showStats && (
            <div className="sq-nav-stats">
              <div
                className="sq-nav-level"
                title={`${xpProgress.current}/${xpProgress.needed} XP to the next level`}
              >
                <span className="sq-nav-level-label">LV {level}</span>
                {renderXpBar('sq-nav-xp')}
              </div>

              <div className="sq-nav-coins px-round" title="Your coins">
                <img className="pixel-art" src={coinIcon} alt="" />
                <span>{rewards.currency}</span>
                <span className="sr-only"> coins</span>
              </div>
            </div>
          )}

          <FriendNotifications />

          <div className="sq-nav-account">{renderAccountButton()}</div>

          <button
            type="button"
            className="sq-nav-toggle px-round px-round--raise"
            aria-expanded={menuOpen}
            aria-controls={MENU_ID}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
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

        <div className="sq-nav-menu-account">{renderAccountButton()}</div>
      </div>
    </header>
  )
}

export default Navbar
