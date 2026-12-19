import { Link } from 'react-router-dom'
import MathText from '../components/MathText.jsx'

function BossReport({ result, studySetId }) {
  const { report } = result
  if (!report) return null
  const top = Math.max(1, ...report.damage.map((row) => row.amount))

  return (
    <section className="boss-report pixel-panel" aria-labelledby="boss-report-heading">
      <h2 id="boss-report-heading">Battle report</h2>
      <p className="boss-report-meta">
        {report.difficultyName} · {report.bossName} · {report.turns}{' '}
        {report.turns === 1 ? 'turn' : 'turns'}
      </p>

      {report.damage.length > 0 ? (
        <>
          <h3>Damage by move</h3>
          <ul className="boss-report-bars">
            {report.damage.map((row) => (
              <li key={row.id}>
                <span className="boss-report-label">{row.name}</span>
                <span className="boss-report-track" aria-hidden="true">
                  <span style={{ width: `${(row.amount / top) * 100}%` }} />
                </span>
                <span className="boss-report-amount">{row.amount}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {report.costly.length > 0 ? (
        <>
          <h3>Misses that cost you the most HP</h3>
          <ol className="boss-report-cards">
            {report.costly.map((card) => (
              <li key={card.id} className="px-round">
                <span className="boss-report-prompt">
                  <MathText text={card.prompt} />
                </span>
                <span className="boss-report-lost">−{card.lost} HP</span>
              </li>
            ))}
          </ol>
          <Link
            className="pixel-btn pixel-btn--gold"
            to={`/studysets/${studySetId}/practice`}
            state={{ only: report.costly.map((card) => card.id) }}
          >
            Practice these
          </Link>
        </>
      ) : null}
    </section>
  )
}

export default BossReport
