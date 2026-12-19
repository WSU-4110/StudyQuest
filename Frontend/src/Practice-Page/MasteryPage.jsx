import { useEffect, useReducer } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import masteryIcon from '../assets/practice/mastery.svg'
import MathText from '../components/MathText.jsx'
import { formatCorrectAnswer, normalizeText } from '../Game-Page/gameEngine.js'
import QuestionCard from '../Game-Page/QuestionCard.jsx'
import { AutoNextBar, AutoNextToggle } from './AutoNextControls.jsx'
import { autoNextDelay, useAutoNext, useAutoNextSetting } from './autoNext.js'
import {
  countStatuses,
  loadSave,
  MASTERED_LEVEL,
  masteryReducer,
  masteryPercent,
  startMastery,
  statusOf,
  writeSave,
} from './masteryMode.js'
import PracticeFrame from './PracticeFrame.jsx'

const FORMAT_LABELS = {
  choice: 'Choose the answer',
  typed: 'Type the answer',
  true_false: 'True or false?',
}

const STATUS_LABELS = { new: 'New', learning: 'Learning', mastered: 'Mastered' }

function isTypingTarget(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'))
}

function cardLabel(current) {
  if (current.retry) return { text: 'Missed earlier, try again', tone: 'is-missed' }
  if (current.missed) return { text: 'Missed last time', tone: 'is-missed' }
  if (current.status === 'new') return { text: 'New card', tone: 'is-new' }
  return { text: 'One more to master', tone: 'is-close' }
}

function keyCount(current) {
  if (current.format === 'true_false') return 2
  if (current.format !== 'choice' || current.question.correctIndexes.length > 1) return 0
  return Math.min(current.question.options.length, 9)
}

function verdict(feedback, streak, current) {
  if (feedback.gaveUp) return { text: 'Here’s the answer.', tone: 'is-revealed' }
  if (!feedback.correct) return { text: 'Not quite. You’ll see this one again.', tone: 'is-wrong' }
  const mastered = feedback.before.level + 1 >= MASTERED_LEVEL
  let text = feedback.countedByPlayer ? 'Counted as right.' : 'Correct!'
  if (current.missed && !feedback.countedByPlayer) text += ' Got it this time.'
  if (mastered) text += ' Card mastered.'
  if (streak >= 3) text += ` ${streak} in a row!`
  return { text, tone: 'is-correct' }
}

function MasteryCounts({ counts }) {
  return (
    <ul className="mastery-counts" aria-label="Your progress">
      <li className="is-mastered">
        <strong>{counts.mastered}</strong> mastered
      </li>
      <li className="is-learning">
        <strong>{counts.learning}</strong> learning
      </li>
      <li className="is-new">
        <strong>{counts.new}</strong> new
      </li>
    </ul>
  )
}

function StatusStats({ counts }) {
  return (
    <dl className="practice-done-stats">
      <div className="px-round is-known">
        <dt>Mastered</dt>
        <dd>{counts.mastered}</dd>
      </div>
      <div className="px-round is-learning">
        <dt>Learning</dt>
        <dd>{counts.learning}</dd>
      </div>
      <div className="px-round">
        <dt>New</dt>
        <dd>{counts.new}</dd>
      </div>
    </dl>
  )
}

function MasteryFeedback({ current, feedback, streak, autoNext, dispatch }) {
  const said = feedback ? verdict(feedback, streak, current) : null
  const typed = current.format === 'typed'
  const showKey =
    typed &&
    feedback?.correct &&
    !feedback.countedByPlayer &&
    normalizeText(feedback.response) !== normalizeText(current.question.answer)

  return (
    <div className="practice-feedback">
      <div className="practice-verdict-box" role="status" aria-live="polite">
        {said ? <p className={`practice-verdict ${said.tone}`}>{said.text}</p> : null}
        {showKey ? (
          <p className="practice-key">
            Answer key: <MathText text={formatCorrectAnswer(current.question)} />
          </p>
        ) : null}
      </div>

      <div className="practice-actions">
        {!feedback ? (
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost"
            onClick={() => dispatch({ type: 'give-up' })}
          >
            I don’t know
          </button>
        ) : (
          <>
            {typed && !feedback.correct && !feedback.gaveUp ? (
              <button
                type="button"
                className="pixel-btn pixel-btn--ghost"
                onClick={() => dispatch({ type: 'override' })}
              >
                I was right
              </button>
            ) : null}
            <button
              type="button"
              className="pixel-btn pixel-btn--gold"
              autoFocus
              onClick={() => dispatch({ type: 'next' })}
            >
              Continue
            </button>
          </>
        )}
      </div>

      {feedback && autoNext ? (
        <AutoNextBar
          key={feedback.correct ? 'right' : 'wrong'}
          delay={autoNextDelay(feedback)}
        />
      ) : null}
    </div>
  )
}

function WelcomeBack({ state, onResume, onRestart }) {
  const counts = countStatuses(state)

  return (
    <section className="practice-done pixel-panel" aria-labelledby="mastery-resume-heading">
      <img className="pixel-icon" src={masteryIcon} alt="" width={56} height={56} />
      <h2 id="mastery-resume-heading">Welcome back</h2>
      <p className="practice-done-note">
        You’re {masteryPercent(state)}% of the way to mastering this set.
      </p>
      <StatusStats counts={counts} />
      <div className="practice-done-actions">
        <button type="button" className="pixel-btn pixel-btn--gold" autoFocus onClick={onResume}>
          Continue where you left off
        </button>
        <button type="button" className="pixel-btn pixel-btn--ghost" onClick={onRestart}>
          Restart
        </button>
      </div>
    </section>
  )
}

function Checkpoint({ state, studySetId, onNext }) {
  const right = state.results.filter((result) => result.correct).length
  const prompts = Object.fromEntries(state.cards.map(({ key, question }) => [key, question.prompt]))

  return (
    <section className="practice-done pixel-panel" aria-labelledby="mastery-checkpoint-heading">
      <img className="pixel-icon" src={masteryIcon} alt="" width={56} height={56} />
      <h2 id="mastery-checkpoint-heading">Round {state.round} complete</h2>
      <p className="practice-done-note">
        {right} of {state.results.length} right on the first try. {masteryPercent(state)}% of the
        way to mastering this set.
      </p>
      <StatusStats counts={countStatuses(state)} />
      <ol className="mastery-round-list">
        {state.roundKeys.map((key) => {
          const status = statusOf(state.progress, key)
          return (
            <li key={key} className="px-round">
              <span className="mastery-round-prompt">
                <MathText text={prompts[key]} />
              </span>
              <span className={`mastery-chip is-${status}`}>{STATUS_LABELS[status]}</span>
            </li>
          )
        })}
      </ol>
      <div className="practice-done-actions">
        <button type="button" className="pixel-btn pixel-btn--gold" autoFocus onClick={onNext}>
          Next round
        </button>
        <Link className="pixel-btn pixel-btn--ghost" to={`/studysets/${studySetId}`}>
          Take a break
        </Link>
      </div>
    </section>
  )
}

function SetMastered({ state, studySetId, onReset }) {
  return (
    <section className="practice-done pixel-panel" aria-labelledby="mastery-done-heading">
      <img className="pixel-icon" src={masteryIcon} alt="" width={56} height={56} />
      <h2 id="mastery-done-heading">Set mastered</h2>
      <dl className="practice-done-stats">
        <div className="px-round is-known">
          <dt>Mastered</dt>
          <dd>{state.cards.length}</dd>
        </div>
        <div className="px-round is-learning">
          <dt>Best streak</dt>
          <dd>{state.bestStreak}</dd>
        </div>
      </dl>
      <p className="practice-done-note">
        You mastered every card in this set. Test yourself with the practice quiz, or start over
        to keep it fresh.
      </p>
      <div className="practice-done-actions">
        <Link className="pixel-btn pixel-btn--gold" to={`/studysets/${studySetId}/quiz`}>
          Take the practice quiz
        </Link>
        <button type="button" className="pixel-btn pixel-btn--ghost" onClick={onReset}>
          Start over
        </button>
        <Link className="pixel-btn pixel-btn--ghost" to={`/studysets/${studySetId}`}>
          Back to study set
        </Link>
      </div>
    </section>
  )
}

function MasteryRun({ studySet, questions, recordKey }) {
  const [state, dispatch] = useReducer(masteryReducer, null, () =>
    startMastery(questions, loadSave(recordKey)),
  )
  const [autoNext, toggleAutoNext] = useAutoNextSetting()
  const asking = state.phase === 'question'

  useAutoNext(asking ? state.feedback : null, autoNext, () => dispatch({ type: 'next' }))

  useEffect(() => {
    writeSave(recordKey, state)
  }, [recordKey, state])

  useEffect(() => {
    function handleKey(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (isTypingTarget(event.target)) return
      if (!/^[1-9]$/.test(event.key)) return
      dispatch({ type: 'pick', index: Number(event.key) - 1 })
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  function startOver() {
    if (window.confirm('Start over? This clears your Mastery progress for this set.')) {
      dispatch({ type: 'reset' })
    }
  }

  if (state.phase === 'resume') {
    return (
      <WelcomeBack
        state={state}
        onResume={() => dispatch({ type: 'resume' })}
        onRestart={() => dispatch({ type: 'reset' })}
      />
    )
  }

  if (state.phase === 'done') {
    return (
      <SetMastered
        state={state}
        studySetId={studySet.id}
        onReset={() => dispatch({ type: 'reset' })}
      />
    )
  }

  if (state.phase === 'checkpoint') {
    return (
      <Checkpoint
        state={state}
        studySetId={studySet.id}
        onNext={() => dispatch({ type: 'next-round' })}
      />
    )
  }

  const { current, feedback } = state
  const label = cardLabel(current)
  const left = state.queue.length + (feedback ? 0 : 1)
  const turnKey = `${state.turn}-${current.key}`
  const keys = keyCount(current)

  return (
    <section aria-label="Mastery">
      <div className="practice-status">
        <span>
          Round <strong>{state.round}</strong> · {left} left
        </span>
        <span>
          Streak <strong>{state.streak}</strong>
        </span>
        <span className="mastery-status-buttons">
          <AutoNextToggle on={autoNext} onToggle={toggleAutoNext} />
          <button type="button" className="pixel-btn pixel-btn--ghost practice-small-btn" onClick={startOver}>
            Start over
          </button>
        </span>
      </div>
      <div className="pixel-progress" aria-hidden="true">
        <span style={{ width: `${masteryPercent(state)}%` }} />
      </div>
      <MasteryCounts counts={countStatuses(state)} />

      <p className="mastery-tag">
        <span className={`mastery-chip ${label.tone}`}>{label.text}</span>
        <span>{FORMAT_LABELS[current.format]}</span>
      </p>

      <QuestionCard
        key={turnKey}
        question={current.question}
        feedback={feedback}
        onSubmit={(response) => dispatch({ type: 'answer', response })}
      />
      <MasteryFeedback
        current={current}
        feedback={feedback}
        streak={state.streak}
        autoNext={autoNext}
        dispatch={dispatch}
      />

      {keys && !feedback ? (
        <p className="keyboard-hint">
          Press <kbd>1</kbd>–<kbd>{keys}</kbd> to pick an answer
        </p>
      ) : null}

      <p className="practice-note practice-footnote">
        A card is mastered once you get it right twice in a row. Progress is saved on this device.
      </p>
    </section>
  )
}

function MasteryPage() {
  const { session } = useAuth()
  const userId = session?.user?.id ?? 'guest'

  return (
    <PracticeFrame title="Mastery" icon={masteryIcon}>
      {(studySet, questions) => (
        <MasteryRun
          key={`${userId}:${studySet.id}`}
          studySet={studySet}
          questions={questions}
          recordKey={`${userId}:${studySet.id}`}
        />
      )}
    </PracticeFrame>
  )
}

export default MasteryPage
