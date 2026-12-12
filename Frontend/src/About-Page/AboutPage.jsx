import { Link } from 'react-router-dom'
import PixelAvatar from '../components/PixelAvatar.jsx'
import { TEAM } from './team.js'
import './AboutPage.css'

// Introduces the team who made StudyQuest: a small card per member with their
// avatar, role and what they worked on. Opened from the landing page.
// `team` defaults to TEAM; tests pass their own list.
function AboutPage({ team = TEAM }) {
  return (
    <div className="about-page">
      <header className="about-intro">
        <h1 className="pixel-heading">Meet the Team</h1>
        <p>We&apos;re the team behind making StudyQuest!</p>
      </header>

      {team.length === 0 ? (
        <p className="about-empty px-round">
          Team info is coming soon. Check back later to meet the team!
        </p>
      ) : (
        <ul className="about-team">
          {team.map((member) => (
            <li key={member.id}>
              <article
                className="about-member px-round px-round--drop"
                aria-labelledby={`member-${member.id}`}
              >
                <div className="about-member-head">
                  <div className="about-member-avatar px-round" aria-hidden="true">
                    <PixelAvatar
                      avatar={member.avatar}
                      equipped={member.equipped}
                      size={64}
                      label=""
                    />
                  </div>
                  <div className="about-member-title">
                    <h2 id={`member-${member.id}`} className="about-member-name">
                      {member.name}
                    </h2>
                    <p className="about-member-role">{member.role}</p>
                  </div>
                </div>

                <h3 className="sr-only">What {member.name} worked on</h3>
                <ul className="about-member-work">
                  {/* The tags never reorder, so their position is a safe key,
                      even if the same tag is listed twice. */}
                  {(member.workedOn ?? []).map((item, index) => (
                    <li key={index} className="px-round">
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ul>
      )}

      <Link className="pixel-btn pixel-btn--ghost about-back" to="/">
        Back to home
      </Link>
    </div>
  )
}

export default AboutPage
