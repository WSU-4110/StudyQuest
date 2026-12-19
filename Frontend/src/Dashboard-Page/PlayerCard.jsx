import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PixelAvatar from '../components/PixelAvatar.jsx'
import TitledName from '../components/TitledName.jsx'
import { getLevelProgress } from '../lib/levelProgress.js'
import { coinBonusPercent, xpBonusPercent } from '../lib/playerStats.js'
import { shownTitle } from '../lib/titleCosmetics.js'
import useMyAvatar, { HIDDEN } from '../lib/useMyAvatar.js'
import { DEFAULT_TITLE } from '../services/achievements.js'
import { getMyProfile } from '../services/profiles.js'
import coinIcon from '../assets/game-modes/coin.svg'
import coinBonusIcon from '../assets/game-modes/coin-bonus.svg'
import flameIcon from '../assets/game-modes/rule-flame.svg'
import starIcon from '../assets/progress/star.svg'

const PLACEHOLDER = '–'

// The player's earned title, or the default while it loads or if it fails.
function useMyTitle(userId) {
  const [title, setTitle] = useState({ userId: null, value: DEFAULT_TITLE })

  useEffect(() => {
    if (!userId) return
    let active = true
    getMyProfile()
      .then((profile) => {
        if (active) setTitle({ userId, value: profile.title || DEFAULT_TITLE })
      })
      .catch((error) => console.error('Failed to load title:', error))
    return () => {
      active = false
    }
  }, [userId])

  return title.userId === userId ? title.value : DEFAULT_TITLE
}

// Avatar, name, level and a couple of quick stats, with links to the profile.
function PlayerCard({ userId, name, rewards, dayStreak, loading }) {
  const { avatar, equipped, ready } = useMyAvatar()
  const title = shownTitle(useMyTitle(userId), equipped)
  const xpProgress = getLevelProgress(rewards?.xp ?? 0)
  const show = (value) => (loading || value == null ? PLACEHOLDER : value)

  return (
    <aside className="pixel-panel player-card" aria-label="Your player">
      <div className="player-card-head">
        <div className="player-card-avatar">
          <PixelAvatar
            avatar={avatar}
            equipped={equipped}
            size={96}
            style={ready ? undefined : HIDDEN}
          />
          <Link className="player-card-edit" to="/profile/edit">
            Edit
          </Link>
        </div>

        <div className="player-card-name">
          <p className="player-card-username">
            <TitledName name={name} title={title} />
          </p>
          <p className="player-card-title">{title}</p>
        </div>
      </div>

      <div className="player-card-level">
        <p>
          <span>{rewards ? `Level ${rewards.level}` : 'Level'}</span>
          <small>
            {rewards ? `${xpProgress.current}/${xpProgress.needed} XP` : PLACEHOLDER}
          </small>
        </p>
        <div
          className="pixel-progress"
          role="progressbar"
          aria-label="Progress to next level"
          aria-valuenow={xpProgress.current}
          aria-valuemin={0}
          aria-valuemax={xpProgress.needed}
        >
          <span style={{ width: `${rewards ? xpProgress.percent : 0}%` }} />
        </div>
      </div>

      <ul className="player-card-stats">
        <li>
          <img className="pixel-art" src={flameIcon} alt="" />
          <span className="player-card-stat-value">{show(dayStreak)}</span>
          <span className="player-card-stat-label">Day streak</span>
        </li>
        <li>
          <img className="pixel-art" src={coinIcon} alt="" />
          <span className="player-card-stat-value">{show(rewards?.currency)}</span>
          <span className="player-card-stat-label">Coins</span>
        </li>
        <li title="Extra XP from your day streak">
          <img className="pixel-art" src={starIcon} alt="" />
          <span className="player-card-stat-value">
            {show(dayStreak == null ? null : `+${xpBonusPercent(dayStreak)}%`)}
          </span>
          <span className="player-card-stat-label">XP bonus</span>
        </li>
        <li title="Extra coins from your level">
          <img className="pixel-art" src={coinBonusIcon} alt="" />
          <span className="player-card-stat-value">
            {show(rewards ? `+${coinBonusPercent(rewards.level)}%` : null)}
          </span>
          <span className="player-card-stat-label">Coin bonus</span>
        </li>
      </ul>

      <Link className="pixel-btn pixel-btn--ghost player-card-button" to="/profile">
        View profile
      </Link>
    </aside>
  )
}

export default PlayerCard
