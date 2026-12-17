import { useEffect, useReducer, useState } from 'react'
import { Link } from 'react-router-dom'
import MathText from '../components/MathText.jsx'
import QuestionImage from '../components/QuestionImage.jsx'
import flashcardsIcon from '../assets/practice/flashcards.svg'
import PracticeFrame from './PracticeFrame.jsx'
import {
  countMarks,
  flashcardsReducer,
  startFlashcards,
  stillLearning,
} from './practiceState.js'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function answerLines(card) {
  if (card.type === 'true_false') return [card.answer ? 'True' : 'False']
  if (card.type === 'multiple_choice') {
    return card.correctIndexes.map((i) => `${LETTERS[i] ?? ''}. ${card.options[i]}`)
  }
  return [card.answer]
}

function isTypingTarget(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'))
}

const MARK_LABELS = { known: 'Got it', learning: 'Still learning' }

function Flashcard({ card, flipped, mark, onFlip }) {
  return (
    <button
      type="button"
      className={flipped ? 'flashcard is-flipped' : 'flashcard'}
      onClick={onFlip}
    >
      <span className="flashcard-inner">
        <span className="flashcard-face flashcard-front pixel-panel" aria-hidden={flipped}>
          <span className="flashcard-top">
            <span className="flashcard-side">Question</span>
            {mark ? (
              <span className={`flashcard-mark ${mark}`}>{MARK_LABELS[mark]}</span>
            ) : null}
          </span>
          <span className="flashcard-content">
            <QuestionImage path={card.imagePath} className="flashcard-image" />
            <span className="flashcard-prompt">
              <MathText text={card.prompt} />
            </span>
            {card.type === 'multiple_choice' ? (
              <span className="flashcard-options">
                {card.options.map((option, index) => (
                  <span key={`${option}-${index}`} className="flashcard-option px-round">
                    <span className="flashcard-letter">{LETTERS[index]}</span>
                    <span>
                      <MathText text={option} />
                    </span>
                  </span>
                ))}
              </span>
            ) : null}
            {card.type === 'true_false' ? (
              <span className="flashcard-hint">True or false?</span>
            ) : null}
          </span>
          <span className="flashcard-tap">Tap to flip</span>
        </span>

        <span className="flashcard-face flashcard-back pixel-panel" aria-hidden={!flipped}>
          <span className="flashcard-top">
            <span className="flashcard-side">Answer</span>
          </span>
          <span className="flashcard-content">
            {answerLines(card).map((line, index) => (
              <span key={index} className="flashcard-answer">
                <MathText text={line} />
              </span>
            ))}
          </span>
          <span className="flashcard-tap">Tap to flip back</span>
        </span>
      </span>
    </button>
  )
}

function FlashcardsDone({ state, studySetId, onReview, onRestart }) {
  const { known, learning } = countMarks(state)
  const total = state.cards.length

  return (
    <section className="practice-done pixel-panel" aria-labelledby="flashcards-done-heading">
      <img className="pixel-icon" src={flashcardsIcon} alt="" width={56} height={56} />
      <h2 id="flashcards-done-heading">
        You went through all {total} {total === 1 ? 'card' : 'cards'}
      </h2>
      {known + learning > 0 ? (
        <dl className="practice-done-stats">
          <div className="px-round is-known">
            <dt>Got it</dt>
            <dd>{known}</dd>
          </div>
          <div className="px-round is-learning">
            <dt>Still learning</dt>
            <dd>{learning}</dd>
          </div>
        </dl>
      ) : (
        <p className="practice-done-note">
          Mark cards as “Got it” or “Still learning” next time to review just
          the ones you missed.
        </p>
      )}
      <div className="practice-done-actions">
        {learning > 0 ? (
          <button type="button" className="pixel-btn pixel-btn--gold" onClick={onReview}>
            Review {learning} still learning
          </button>
        ) : null}
        <button
          type="button"
          className={learning > 0 ? 'pixel-btn pixel-btn--ghost' : 'pixel-btn pixel-btn--gold'}
          onClick={onRestart}
        >
          Start over
        </button>
        <Link className="pixel-btn pixel-btn--ghost" to={`/studysets/${studySetId}`}>
          Back to study set
        </Link>
      </div>
    </section>
  )
}

function FlashcardDeck({ studySet, questions }) {
  const [state, dispatch] = useReducer(flashcardsReducer, questions, startFlashcards)
  const [reviewing, setReviewing] = useState(false)

  useEffect(() => {
    function handleKey(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (isTypingTarget(event.target)) return
      if (event.key === 'ArrowRight') {
        dispatch({ type: 'next' })
      } else if (event.key === 'ArrowLeft') {
        dispatch({ type: 'prev' })
      } else if (
        (event.key === ' ' || event.key === 'Enter') &&
        !event.target?.closest?.('button, a')
      ) {
        event.preventDefault()
        dispatch({ type: 'flip' })
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  function restart(cards, review) {
    setReviewing(review)
    dispatch({ type: 'restart', questions: cards })
  }

  if (state.done) {
    return (
      <FlashcardsDone
        state={state}
        studySetId={studySet.id}
        onReview={() => restart(stillLearning(state), true)}
        onRestart={() => restart(questions, false)}
      />
    )
  }

  const card = state.cards[state.position]
  const total = state.cards.length
  const progress = ((state.position + 1) / total) * 100

  return (
    <section aria-label="Flashcards">
      <div className="practice-status">
        <span aria-live="polite">
          Card <strong>{state.position + 1}</strong> of {total}
          {reviewing ? ' · still learning' : ''}
        </span>
        <button
          type="button"
          className="pixel-btn pixel-btn--ghost practice-small-btn"
          aria-pressed={state.shuffled}
          onClick={() => dispatch({ type: 'shuffle' })}
        >
          {state.shuffled ? 'Shuffled' : 'Shuffle'}
        </button>
      </div>
      <div className="pixel-progress" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>

      <Flashcard
        card={card}
        flipped={state.flipped}
        mark={state.marks[card.id]}
        onFlip={() => dispatch({ type: 'flip' })}
      />

      <div className="flashcard-controls">
        <button
          type="button"
          className="pixel-btn pixel-btn--ghost fc-prev"
          disabled={state.position === 0}
          onClick={() => dispatch({ type: 'prev' })}
        >
          <span aria-hidden="true">◀</span> Back
        </button>
        <button
          type="button"
          className="pixel-btn pixel-btn--ghost fc-learning"
          onClick={() => dispatch({ type: 'mark', mark: 'learning' })}
        >
          Still learning
        </button>
        <button
          type="button"
          className="pixel-btn pixel-btn--gold fc-known"
          onClick={() => dispatch({ type: 'mark', mark: 'known' })}
        >
          Got it
        </button>
        <button
          type="button"
          className="pixel-btn pixel-btn--ghost fc-next"
          onClick={() => dispatch({ type: 'next' })}
        >
          {state.position + 1 === total ? 'Finish' : 'Next'} <span aria-hidden="true">▶</span>
        </button>
      </div>

      <p className="keyboard-hint">
        <kbd>Space</kbd> flips · <kbd>←</kbd> <kbd>→</kbd> move between cards
      </p>
    </section>
  )
}

function FlashcardsPage() {
  return (
    <PracticeFrame title="Flashcards" icon={flashcardsIcon}>
      {(studySet, questions) => (
        <FlashcardDeck key={studySet.id} studySet={studySet} questions={questions} />
      )}
    </PracticeFrame>
  )
}

export default FlashcardsPage
