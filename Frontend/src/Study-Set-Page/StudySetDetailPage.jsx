import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toQuestions } from '../Game-Page/gameEngine.js'
import { GAME_MODES, getEligibleCards } from '../Game-Page/gameModes.js'
import { PRACTICE_MODES } from '../Practice-Page/practiceModes.js'
import { useStudySet, useStudySets } from './StudySetContext.jsx'
import QuestionImage from '../components/QuestionImage.jsx'
import MathText from '../components/MathText.jsx'
import { formatCount, visibilityLabel } from '../lib/studySets.js'
import { cardMatchesSearch, describeCardTypes } from '../lib/studySetBrowse.js'
import './StudySetDetailPage.css'

function getCardType(card) {
  return card.type ?? 'short_answer'
}

function typeLabel(type) {
  if (type === 'multiple_choice') return 'Multiple choice'
  if (type === 'true_false') return 'True / false'
  return 'Short answer'
}

function getCorrectIndexes(card) {
  if (Array.isArray(card.correctIndexes)) return card.correctIndexes
  if (typeof card.correctIndex === 'number') return [card.correctIndex]
  return []
}

function CardAnswer({ card }) {
  const type = getCardType(card)

  if (type === 'multiple_choice') {
    const correctIndexes = getCorrectIndexes(card)
    return (
      <div>
        <h2>Options</h2>
        <ul className="detail-option-list">
          {(card.options ?? []).map((option, optionIndex) => {
            const isCorrect = correctIndexes.includes(optionIndex)
            return (
              <li
                key={`${option}-${optionIndex}`}
                className={
                  isCorrect ? 'detail-option px-round correct' : 'detail-option px-round'
                }
              >
                <span>
                  <MathText text={option} />
                </span>
                {isCorrect ? (
                  <span className="correct-badge">Correct</span>
                ) : null}
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  if (type === 'true_false') {
    return (
      <div>
        <h2>Answer</h2>
        <p>{card.answer ? 'True' : 'False'}</p>
      </div>
    )
  }

  return (
    <div>
      <h2>Answer</h2>
      <p>
        <MathText text={card.answer} />
      </p>
    </div>
  )
}

function PracticeTiles({ studySet }) {
  const ready = toQuestions(studySet.cards).length > 0

  return (
    <section className="practice-tiles-section" aria-labelledby="practice-tiles-heading">
      <h2 id="practice-tiles-heading" className="section-heading">
        Practice
      </h2>
      <ul className="practice-tiles">
        {PRACTICE_MODES.map((mode) => {
          const content = (
            <>
              <img
                className="pixel-icon"
                src={mode.icon}
                alt=""
                width={48}
                height={48}
              />
              <span className="game-tile-name">{mode.name}</span>
            </>
          )

          return (
            <li key={mode.id}>
              {ready ? (
                <Link
                  className="game-tile px-round px-round--drop"
                  to={`/studysets/${studySet.id}/${mode.path}`}
                >
                  {content}
                </Link>
              ) : (
                <span
                  className="game-tile px-round px-round--drop disabled"
                  title="Add a question with its answer to practice"
                >
                  {content}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function GameTiles({ studySet }) {
  return (
    <section className="game-tiles-section">
      <h2 className="section-heading">Games</h2>
      <ul className="game-tiles">
        {GAME_MODES.map((mode) => {
          const eligibleCount = getEligibleCards(mode, studySet.cards).length
          const playable = eligibleCount >= mode.minCards
          const content = (
            <>
              <img
                className="pixel-icon"
                src={mode.icon}
                alt=""
                width={48}
                height={48}
              />
              <span className="game-tile-name">{mode.name}</span>
            </>
          )

          return (
            <li key={mode.id}>
              {playable ? (
                <Link
                  className="game-tile px-round px-round--drop"
                  to={`/studysets/${studySet.id}/play/${mode.id}`}
                >
                  {content}
                </Link>
              ) : (
                <span
                  className="game-tile px-round px-round--drop disabled"
                  title={`Needs at least ${mode.minCards} eligible cards`}
                >
                  {content}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// Cards with a search box and a "Hide answers" mode for testing yourself:
// answers stay hidden until you reveal them one card at a time.
function CardList({ cards }) {
  const [query, setQuery] = useState('')
  const [hideAnswers, setHideAnswers] = useState(false)
  const [revealed, setRevealed] = useState(() => new Set())

  const shown = cards
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => cardMatchesSearch(card, query))
  const searching = query.trim() !== ''

  function toggleHidden() {
    setHideAnswers((prev) => !prev)
    setRevealed(new Set())
  }

  function reveal(index) {
    setRevealed((prev) => new Set(prev).add(index))
  }

  return (
    <section className="detail-cards" aria-labelledby="detail-cards-heading">
      <div className="detail-cards-head">
        <h2 id="detail-cards-heading" className="section-heading">
          Cards
        </h2>
        {cards.length > 0 ? (
          <div className="detail-cards-tools">
            <input
              type="text"
              className="card-search px-round"
              aria-label="Search cards"
              placeholder="Search cards"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('')
              }}
            />
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost hide-answers-btn"
              aria-pressed={hideAnswers}
              onClick={toggleHidden}
            >
              {hideAnswers ? 'Show answers' : 'Hide answers'}
            </button>
          </div>
        ) : null}
      </div>

      {searching ? (
        <p className="detail-cards-count" aria-live="polite">
          {shown.length} of {formatCount(cards.length, 'card')} match
        </p>
      ) : null}

      {searching && shown.length === 0 ? (
        <p className="detail-cards-empty">
          No cards match “{query.trim()}”.{' '}
          <button type="button" className="link-button" onClick={() => setQuery('')}>
            Clear search
          </button>
        </p>
      ) : null}

      <ol className="detail-card-list">
        {shown.map(({ card, index }) => {
          const type = getCardType(card)
          const answerHidden = hideAnswers && !revealed.has(index)
          return (
            <li key={index} className="detail-card pixel-panel">
              <div className="detail-card-head">
                <span className="card-number" aria-hidden="true">
                  {index + 1}
                </span>
                <p className="card-type-label">{typeLabel(type)}</p>
              </div>
              <div className="detail-fields">
                <div>
                  <h2>Question</h2>
                  <QuestionImage path={card.imagePath} />
                  <p>
                    <MathText text={card.question} />
                  </p>
                </div>
                {answerHidden ? (
                  <div className="hidden-answer">
                    <button
                      type="button"
                      className="pixel-btn pixel-btn--ghost"
                      onClick={() => reveal(index)}
                      aria-label={`Show answer for card ${index + 1}`}
                    >
                      Show answer
                    </button>
                  </div>
                ) : (
                  <CardAnswer card={card} />
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function StudySetDetailPage() {
  const { id } = useParams()
  const { isOwnStudySet } = useStudySets()
  const { studySet, loading } = useStudySet(id)

  if (loading) {
    return (
      <main className="study-set-detail">
        <p>Loading study set…</p>
      </main>
    )
  }

  if (!studySet) {
    return (
      <main className="study-set-detail">
        <p>Study set not found.</p>
        <Link className="back-link" to="/studysets">
          Back to library
        </Link>
      </main>
    )
  }

  return (
    <main className="study-set-detail">
      <div className="detail-top">
        {isOwnStudySet(studySet.id) ? (
          <>
            <Link className="back-link" to="/studysets">
              Back to library
            </Link>
            <Link
              className="edit-link pixel-btn pixel-btn--ghost"
              to={`/studysets/${studySet.id}/edit`}
            >
              Edit
            </Link>
          </>
        ) : (
          <Link className="back-link" to={`/discover/${studySet.id}`}>
            Back to set details
          </Link>
        )}
      </div>
      <h1 className="pixel-heading">{studySet.title}</h1>
      <p className="card-count">
        {formatCount(studySet.cards.length, 'card')}
        {studySet.subject ? ` · ${studySet.subject}` : ''}
        {isOwnStudySet(studySet.id) ? ` · ${visibilityLabel(studySet.visibility)}` : ''}
      </p>
      {studySet.cards.length > 0 ? (
        <p className="card-types">{describeCardTypes(studySet.cards)}</p>
      ) : null}
      {studySet.tags?.length ? (
        <ul className="detail-tags" aria-label="Tags">
          {studySet.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      ) : null}

      {studySet.cards.length > 0 ? <PracticeTiles studySet={studySet} /> : null}

      {studySet.cards.length > 0 ? <GameTiles studySet={studySet} /> : null}

      <CardList key={studySet.id} cards={studySet.cards} />
    </main>
  )
}

export default StudySetDetailPage
