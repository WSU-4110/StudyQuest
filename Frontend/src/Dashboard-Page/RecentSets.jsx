import { Link } from 'react-router-dom'
import { formatCardCount } from './dashboard.js'
import BookIcon from '../Study-Set-Page/BookIcon.jsx'

function RecentSets({ items }) {
  if (items.length === 0) return null

  return (
    <section className="dashboard-section" aria-labelledby="recents-heading">
      <div className="dashboard-section-head">
        <h2 id="recents-heading" className="pixel-heading">
          Recents
        </h2>
        <Link className="dashboard-link pixel-focus" to="/studysets">
          View library →
        </Link>
      </div>

      <ul className="recents-grid">
        {items.map(({ set, lastScore }, index) => (
          <li key={set.id}>
            <Link
              className="recent-item px-round px-round--drop"
              to={`/studysets/${set.id}`}
            >
              <span className="recent-icon" aria-hidden="true">
                <BookIcon index={index} />
              </span>
              <span className="recent-text">
                <span className="recent-title">{set.title}</span>
                <span className="recent-meta">
                  {formatCardCount(set.cards?.length ?? 0)} ·{' '}
                  {lastScore !== null ? `${lastScore}%` : 'New'}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default RecentSets
