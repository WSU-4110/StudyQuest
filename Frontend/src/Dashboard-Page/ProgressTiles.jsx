import { getLevelProgress } from '../lib/levelProgress.js'
import levelIcon from '../assets/progress/level.svg'
import xpIcon from '../assets/progress/total-xp.svg'
import coinIcon from '../assets/game-modes/coin.svg'
import gamesIcon from '../assets/progress/games-played.svg'
import starIcon from '../assets/progress/star.svg'

const PLACEHOLDER = '–'

function ProgressTiles({ rewards, summary, loading }) {
  const xpProgress = getLevelProgress(rewards?.xp ?? 0)
  const show = (value) => (loading || value === null || value === undefined ? PLACEHOLDER : value)

  const tiles = [
    {
      key: 'level',
      icon: levelIcon,
      value: rewards ? `LV ${rewards.level}` : show(null),
      label: rewards
        ? `${xpProgress.current}/${xpProgress.needed} XP to next level`
        : 'Level',
    },
    { key: 'xp', icon: xpIcon, value: show(rewards?.xp), label: 'Total XP' },
    { key: 'coins', icon: coinIcon, value: show(rewards?.currency), label: 'Coins' },
    { key: 'played', icon: gamesIcon, value: show(summary.played), label: 'Games played' },
    {
      key: 'average',
      icon: starIcon,
      value: show(summary.averageScore === null ? null : `${summary.averageScore}%`),
      label: 'Average score',
    },
  ]

  return (
    <section className="dashboard-section" aria-labelledby="progress-heading">
      <h2 id="progress-heading" className="pixel-heading">
        Your progress
      </h2>

      <ul className="progress-tiles">
        {tiles.map((tile) => (
          <li
            key={tile.key}
            className={`pixel-panel progress-tile progress-tile--${tile.key}`}
          >
            <img className="progress-tile-icon pixel-art" src={tile.icon} alt="" />
            <span className="progress-tile-value">{tile.value}</span>
            <span className="progress-tile-label">{tile.label}</span>
            {tile.key === 'level' && rewards && (
              <div
                className="pixel-progress"
                role="progressbar"
                aria-label={`Level ${rewards.level} progress`}
                aria-valuenow={xpProgress.current}
                aria-valuemin={0}
                aria-valuemax={xpProgress.needed}
              >
                <span style={{ width: `${xpProgress.percent}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ProgressTiles
