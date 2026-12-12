import { Link } from 'react-router-dom'
import PixelAvatar from '../components/PixelAvatar.jsx'
import { TEAM } from './team.js'
import './AboutPage.css'

// Introduces the team who made StudyQuest: a small card per member with their
// avatar, role and what they worked on. Opened from the landing page.
function AboutPage() {
  return (
    <div className="about-page">
      <header className="about-intro">
        <h1 className="pixel-heading">Meet the Team</h1>
        <p>We&apos;re the team behind making StudyQuest!</p>
      </header>

      <ul className="about-team">
        {TEAM.map((member, index) => (
          <li key={member.name}>
            <article
              className="about-member px-round px-round--drop"
              aria-labelledby={`member-${index}`}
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
                  <h2 id={`member-${index}`} className="about-member-name">
                    {member.name}
                  </h2>
                  <p className="about-member-role">{member.role}</p>
                </div>
              </div>

              <h3 className="sr-only">What {member.name} worked on</h3>
              <ul className="about-member-work">
                {member.workedOn.map((item) => (
                  <li key={item} className="px-round">
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          </li>
        ))}
      </ul>

      <Link className="pixel-btn pixel-btn--ghost about-back" to="/">
        Back to home
      </Link>
    </div>
  )
}

export default AboutPage
