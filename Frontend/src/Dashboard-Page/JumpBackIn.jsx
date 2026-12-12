import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCardCount, pickJumpScenes } from './dashboard.js'
import torchSprite from '../assets/game-modes/dungeon-torch.svg'
import slimeSprite from '../assets/game-modes/boss-slime.svg'
import ghostSprite from '../assets/game-modes/dungeon-ghost.svg'
import questionIcon from '../assets/game-modes/card-icon-question.svg'
import answerIcon from '../assets/game-modes/card-icon-answer.svg'
import trueIcon from '../assets/game-modes/card-icon-true.svg'

// The picture on the right of a card. Backgrounds are set in Dashboard.css
// by the jump-card--{scene} class.
function SceneArt({ scene }) {
  if (scene === 'forest') {
    // A standing horse, bobbing in place like the dungeon slime.
    return (
      <div className="jump-art jump-art--forest" aria-hidden="true">
        <span className="jump-runner" />
      </div>
    )
  }

  if (scene === 'desk') {
    // Match Up cards resting on the desk.
    return (
      <div className="jump-art jump-art--desk" aria-hidden="true">
        {[questionIcon, answerIcon, trueIcon].map((icon) => (
          <span key={icon} className="jump-desk-card">
            <img className="pixel-art" src={icon} alt="" />
          </span>
        ))}
      </div>
    )
  }

  if (scene === 'haunted') {
    // The Survival ghost under the moon.
    return (
      <div className="jump-art jump-art--haunted" aria-hidden="true">
        <span className="jump-moon" />
        <img className="jump-ghost pixel-art" src={ghostSprite} alt="" />
      </div>
    )
  }

  // The slime standing on the ledge between two wall torches. The torch
  // image holds a pair, so each side crops it to one torch.
  return (
    <div className="jump-art" aria-hidden="true">
      <span className="jump-torch jump-torch--left">
        <img className="pixel-art" src={torchSprite} alt="" />
      </span>
      <img className="jump-slime pixel-art" src={slimeSprite} alt="" />
      <span className="jump-torch jump-torch--right">
        <img className="pixel-art" src={torchSprite} alt="" />
      </span>
    </div>
  )
}

function JumpCard({ item, position, count, active, scene }) {
  const { set, lastScore } = item
  const cardCount = set.cards?.length ?? 0
  const played = lastScore !== null

  return (
    <article
      className={`jump-card jump-card--${scene}`}
      aria-roledescription="slide"
      aria-label={`${position} of ${count}: ${set.title}`}
      aria-hidden={!active}
      inert={!active}
    >
      <div className="jump-content">
        {played ? (
          <div className="jump-progress-row">
            <div
              className="pixel-progress pixel-progress--score"
              role="progressbar"
              aria-label="Last score"
              aria-valuenow={lastScore}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${lastScore}%` }} />
            </div>
            <span className="jump-progress-label">{lastScore}%</span>
          </div>
        ) : (
          <span className="jump-new-badge px-round">New</span>
        )}

        <p className="jump-kicker">Study set</p>
        <h3 className="jump-title">{set.title}</h3>
        <p className="jump-meta">
          {formatCardCount(cardCount)} ·{' '}
          {played ? `Last score ${lastScore}%` : 'Not played yet'}
        </p>

        <div className="jump-actions">
          <Link
            className="pixel-btn pixel-btn--gold"
            to={`/studysets/${set.id}`}
            data-sound="continue-quest"
          >
            ▶ Continue
          </Link>
          {cardCount > 0 && (
            <Link className="jump-secondary pixel-focus" to={`/studysets/${set.id}/quiz`}>
              Practice quiz
            </Link>
          )}
        </div>
      </div>

      <SceneArt scene={scene} />
    </article>
  )
}

function JumpBackIn({ items }) {
  const [index, setIndex] = useState(0)
  const count = items.length
  const scenes = useMemo(() => pickJumpScenes(items), [items])

  if (count === 0) return null

  const current = Math.min(index, count - 1)
  const goTo = (next) => setIndex((next + count) % count)

  return (
    <section className="dashboard-section" aria-labelledby="jump-back-heading">
      <div className="dashboard-section-head">
        <h2 id="jump-back-heading" className="pixel-heading">
          Jump back in
        </h2>

        {count > 1 && (
          <div className="jump-controls">
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost pixel-btn--icon"
              aria-label="Previous study set"
              data-sound="carousel-prev"
              onClick={() => goTo(current - 1)}
            >
              ◀
            </button>
            <div className="jump-dots">
              {items.map((item, i) => (
                <button
                  key={item.set.id}
                  type="button"
                  className="jump-dot pixel-focus"
                  aria-label={`Show study set ${i + 1} of ${count}`}
                  aria-current={i === current}
                  onClick={() => goTo(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost pixel-btn--icon"
              aria-label="Next study set"
              data-sound="carousel-next"
              onClick={() => goTo(current + 1)}
            >
              ▶
            </button>
          </div>
        )}
      </div>

      <div
        className="jump-viewport"
        aria-roledescription="carousel"
        aria-label="Recent study sets"
      >
        <div
          className="jump-track"
          style={{ transform: `translateX(-${current * 100}%)` }}
        >
          {items.map((item, i) => (
            <JumpCard
              key={item.set.id}
              item={item}
              position={i + 1}
              count={count}
              active={i === current}
              scene={scenes[i]}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export default JumpBackIn
