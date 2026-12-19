import { useReducer } from 'react'
import { Link } from 'react-router-dom'
import MathText from '../components/MathText.jsx'
import freePracticeIcon from '../assets/practice/free-practice.svg'
import { formatCorrectAnswer, formatResponse, normalizeText } from '../Game-Page/gameEngine.js'
import QuestionCard from '../Game-Page/QuestionCard.jsx'
import { AutoNextBar, AutoNextToggle } from './AutoNextControls.jsx'
import { autoNextDelay, useAutoNext, useAutoNextSetting } from './autoNext.js'
import PracticeFrame from './PracticeFrame.jsx'
import { missedQuestions, practiceReducer, startPractice } from './practiceState.js'

function verdict(feedback) {
  if (feedback.gaveUp) return { text: 'Here’s the answer.', tone: 'is-revealed' }
  if (feedback.countedByPlayer) return { text: 'Counted as right.', tone: 'is-correct' }
  if (feedback.correct) return { text: 'Correct!', tone: 'is-correct' }
  return { text: 'Not quite.', tone: 'is-wrong' }
}

function showsAnswerKey(question, feedback) {
  return (
    question.type === 'short_answer' &&
    feedback.correct &&
    normalizeText(feedback.response) !== normalizeText(question.answer)
  )
}

function PracticeSummary({ state, studySetId, onRetryMissed, onRestart }) {
  const right = state.results.filter((result) => result.correct).length
  const total = state.results.length
  const missed = state.results.filter((result) => !result.correct)

  return (
    <>
      <section className="practice-done pixel-panel" aria-labelledby="practice-done-heading">
        <img className="pixel-icon" src={freePracticeIcon} alt="" width={56} height={56} />
        <h2 id="practice-done-heading">Practice complete</h2>
        <dl className="practice-done-stats">
          <div className="px-round is-known">
            <dt>Right</dt>
            <dd>{right}</dd>
          </div>
          <div className="px-round is-learning">
            <dt>To review</dt>
            <dd>{missed.length}</dd>
          </div>
        </dl>
        <p className="practice-done-note">
          {missed.length === 0
            ? `You got all ${total} right. Nice work!`
            : 'Missed questions are listed below with their answers.'}
        </p>
        <div className="practice-done-actions">
          {missed.length > 0 ? (
            <button type="button" className="pixel-btn pixel-btn--gold" onClick={onRetryMissed}>
              Practice the {missed.length} you missed
            </button>
          ) : null}
          <button
            type="button"
            className={missed.length > 0 ? 'pixel-btn pixel-btn--ghost' : 'pixel-btn pixel-btn--gold'}
            onClick={onRestart}
          >
            Go again
          </button>
          <Link className="pixel-btn pixel-btn--ghost" to={`/studysets/${studySetId}`}>
            Back to study set
          </Link>
        </div>
      </section>

      {missed.length > 0 ? (
        <section className="practice-review" aria-labelledby="practice-review-heading">
          <h2 id="practice-review-heading" className="practice-section-heading">
            To review
          </h2>
          <ol className="practice-missed">
            {missed.map(({ question, response, gaveUp }) => (
              <li key={question.id} className="pixel-panel">
                <p className="missed-prompt">
                  <MathText text={question.prompt} />
                </p>
                <p className="missed-answer">
                  Answer: <MathText text={formatCorrectAnswer(question)} />
                </p>
                <p className="missed-yours">
                  {gaveUp ? (
                    'You skipped this one.'
                  ) : (
                    <>
                      You said: <MathText text={formatResponse(question, response)} />
                    </>
                  )}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </>
  )
}

function PracticeRun({ studySet, questions }) {
  const [state, dispatch] = useReducer(practiceReducer, questions, startPractice)
  const [autoNext, toggleAutoNext] = useAutoNextSetting()

  useAutoNext(state.feedback, autoNext, () => dispatch({ type: 'next' }))

  if (state.done) {
    return (
      <PracticeSummary
        state={state}
        studySetId={studySet.id}
        onRetryMissed={() => dispatch({ type: 'restart', questions: missedQuestions(state) })}
        onRestart={() => dispatch({ type: 'restart', questions })}
      />
    )
  }

  const question = state.questions[state.position]
  const total = state.questions.length
  const { feedback } = state
  const right = state.results.filter((result) => result.correct).length
  const answered = state.position + (feedback ? 1 : 0)
  const isLast = state.position + 1 === total
  const said = feedback ? verdict(feedback) : null

  return (
    <section aria-label="Free practice">
      <div className="practice-status">
        <span>
          Question <strong>{state.position + 1}</strong> of {total}
        </span>
        <span>{right} right so far</span>
        <AutoNextToggle on={autoNext} onToggle={toggleAutoNext} />
      </div>
      <div className="pixel-progress" aria-hidden="true">
        <span style={{ width: `${(answered / total) * 100}%` }} />
      </div>

      <QuestionCard
        key={`${state.round}-${state.position}`}
        question={question}
        feedback={feedback}
        onSubmit={(response) => dispatch({ type: 'answer', response })}
      />

      <div className="practice-feedback">
        <div className="practice-verdict-box" role="status" aria-live="polite">
          {said ? <p className={`practice-verdict ${said.tone}`}>{said.text}</p> : null}
          {feedback && showsAnswerKey(question, feedback) ? (
            <p className="practice-key">
              Answer key: <MathText text={formatCorrectAnswer(question)} />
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
              {question.type === 'short_answer' && !feedback.correct && !feedback.gaveUp ? (
                <button
                  type="button"
                  className="pixel-btn pixel-btn--ghost"
                  onClick={() => dispatch({ type: 'count-as-right' })}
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
                {isLast ? 'See how you did' : 'Next question'}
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
    </section>
  )
}

function FreePracticePage() {
  return (
    <PracticeFrame title="Free Practice" icon={freePracticeIcon} focusable>
      {(studySet, questions) => (
        <PracticeRun key={studySet.id} studySet={studySet} questions={questions} />
      )}
    </PracticeFrame>
  )
}

export default FreePracticePage
