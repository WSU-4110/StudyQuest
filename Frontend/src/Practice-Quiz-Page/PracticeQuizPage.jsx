import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import practiceQuizIcon from '../assets/practice/practice-quiz.svg'
import MathInput from '../components/MathInput.jsx'
import MathText from '../components/MathText.jsx'
import QuestionImages from '../components/QuestionImages.jsx'
import { fitsAiLimits, gradeAnswersWithAi, MAX_AI_CONTEXT, MAX_AI_GRADED } from '../lib/gradeAnswers.js'
import { imagesText } from '../lib/cardImages.js'
import { rewardsEarned } from '../lib/playerStats.js'
import { supabase } from '../lib/supabaseClient.js'
import { awardRewards, REWARD_AMOUNTS } from '../services/rewards.js'
import { useStudySet } from '../Study-Set-Page/StudySetContext.jsx'
import {
  acceptAnswers,
  answersToRecheck,
  formatCorrectAnswer,
  formatResponse,
  generateQuiz,
  scoreQuiz,
} from './quizLogic.js'
import {
  clearDraft,
  countAnswered,
  findUnanswered,
  hasProgress,
  isAnswered,
  newAttempt,
  readDraft,
  restoreAttempt,
  typeLabel,
  writeDraft,
} from './quizSession.js'
import './PracticeQuizPage.css'

function pictureContext(question) {
  const context = imagesText(question).slice(0, MAX_AI_CONTEXT)
  return context ? { context } : {}
}

// Typed answers that missed the local check get a second look from Gemini,
// which accepts different wording with the same meaning.
async function recheckWithAi(scored) {
  const toCheck = answersToRecheck(scored)
    .map(({ question, response }) => ({
      id: question.id,
      item: {
        question: question.prompt,
        expected: question.answer,
        answer: String(response).trim(),
        ...pictureContext(question),
      },
    }))
    .filter(({ item }) => fitsAiLimits(item))
    .slice(0, MAX_AI_GRADED)
  if (toCheck.length === 0) return scored

  const verdicts = await gradeAnswersWithAi(toCheck.map(({ item }) => item))
  return acceptAnswers(
    scored,
    toCheck.filter((_, i) => verdicts[i]).map(({ id }) => id),
  )
}

function differsFromKey(question, response) {
  return (
    question.type === 'short_answer' &&
    String(response ?? '').trim().toLowerCase() !==
      String(question.answer).trim().toLowerCase()
  )
}

async function recordQuizResult(correct, total) {
  const { error } = await supabase.rpc('record_quiz_result', {
    p_correct: correct,
    p_total: total,
  })
  if (error) throw new Error(error.message)
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function scrollToElement(element, block = 'center') {
  element?.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block })
}

function QuestionField({ question, value, onChange }) {
  const name = `question-${question.id}`

  if (question.type === 'true_false') {
    return (
      <div className="quiz-choices quiz-choices--two">
        {[true, false].map((option) => (
          <label key={String(option)} className="quiz-choice px-round">
            <input
              type="radio"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>{option ? 'True' : 'False'}</span>
          </label>
        ))}
      </div>
    )
  }

  if (question.type === 'multiple_choice') {
    const selected = value ?? []
    const multi = question.correctIndexes.length > 1
    return (
      <div className="quiz-choices">
        {multi ? <p className="quiz-hint">Select all that apply.</p> : null}
        {question.options.map((option, optionIndex) => (
          <label key={`${option}-${optionIndex}`} className="quiz-choice px-round">
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={name}
              checked={selected.includes(optionIndex)}
              onChange={() => {
                if (!multi) return onChange([optionIndex])
                onChange(
                  selected.includes(optionIndex)
                    ? selected.filter((i) => i !== optionIndex)
                    : [...selected, optionIndex],
                )
              }}
            />
            <span>
              <MathText text={option} />
            </span>
          </label>
        ))}
      </div>
    )
  }

  return (
    <MathInput
      className="quiz-text-input px-round"
      value={value ?? ''}
      onChange={onChange}
      placeholder="Type your answer"
      aria-label="Your answer"
      autoComplete="off"
      enterKeyHint="next"
    />
  )
}

function QuestionNav({ questions, responses, flagged, onJump }) {
  return (
    <nav className="quiz-nav pixel-panel" aria-label="Questions">
      <p className="quiz-nav-title">Questions</p>
      <ol className="quiz-nav-list">
        {questions.map((question, index) => {
          const answered = isAnswered(question, responses[question.id])
          const isFlagged = flagged.has(question.id)
          let className = 'quiz-chip px-round'
          if (answered) className += ' is-answered'
          if (isFlagged) className += ' is-flagged'
          return (
            <li key={question.id}>
              <button
                type="button"
                className={className}
                aria-label={`Question ${index + 1}, ${answered ? 'answered' : 'not answered'}${isFlagged ? ', flagged' : ''}`}
                onClick={() => onJump(index)}
              >
                {index + 1}
              </button>
            </li>
          )
        })}
      </ol>
      <ul className="quiz-nav-legend" aria-hidden="true">
        <li>
          <span className="quiz-swatch is-answered" />
          Answered
        </li>
        <li>
          <span className="quiz-swatch" />
          Not yet
        </li>
        <li>
          <span className="quiz-swatch is-flagged" />
          Flagged
        </li>
      </ul>
    </nav>
  )
}

function QuizForm({ attempt, restored, submitting, onAnswer, onClear, onFlag, onStartOver, onSubmit }) {
  const itemRefs = useRef([])
  const submitRef = useRef(null)
  const [confirming, setConfirming] = useState(false)
  const { questions, responses } = attempt
  const flagged = new Set(attempt.flagged)
  const answered = countAnswered(questions, responses)
  const unanswered = questions.length - answered
  const showConfirm = confirming && unanswered > 0

  function jumpTo(index) {
    const item = itemRefs.current[index]
    if (!item) return
    scrollToElement(item)
    const field = item.querySelector('input:checked') ?? item.querySelector('input')
    field?.focus({ preventScroll: true })
  }

  function currentIndex() {
    const item = document.activeElement?.closest?.('[data-quiz-index]')
    return item ? Number(item.dataset.quizIndex) : -1
  }

  function goToUnanswered(after = currentIndex()) {
    const index = findUnanswered(questions, responses, after)
    if (index >= 0) jumpTo(index)
  }

  function handleKeyDown(event) {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return
    event.preventDefault()
    const index = Number(event.target.closest('[data-quiz-index]')?.dataset.quizIndex ?? -1)
    if (index >= 0 && index + 1 < questions.length) jumpTo(index + 1)
    else submitRef.current?.focus()
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    if (unanswered > 0 && !confirming) {
      setConfirming(true)
      return
    }
    setConfirming(false)
    onSubmit()
  }

  return (
    <>
      {restored ? (
        <p className="quiz-restored px-round" role="status">
          <span>Picked up where you left off.</span>
          <button type="button" className="quiz-link-btn" onClick={onStartOver}>
            Start over
          </button>
        </p>
      ) : null}

      <div className="quiz-layout">
        <QuestionNav
          questions={questions}
          responses={responses}
          flagged={flagged}
          onJump={jumpTo}
        />

        <form className="quiz-form" onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate>
          <p className="quiz-tip">
            Press <kbd>Enter</kbd> to go to the next question.
          </p>
          <ol className="quiz-list">
            {questions.map((question, index) => {
              const value = responses[question.id]
              const done = isAnswered(question, value)
              const isFlagged = flagged.has(question.id)
              let className = 'quiz-item pixel-panel'
              if (done) className += ' is-answered'
              if (isFlagged) className += ' is-flagged'
              return (
                <li
                  key={question.id}
                  ref={(element) => {
                    itemRefs.current[index] = element
                  }}
                  data-quiz-index={index}
                  className={className}
                >
                  <span className="card-number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className="quiz-body">
                    <div className="quiz-item-head">
                      <span className="quiz-type">{typeLabel(question.type)}</span>
                      <div className="quiz-item-tools">
                        {done ? (
                          <button
                            type="button"
                            className="quiz-tool"
                            aria-label={`Clear answer ${index + 1}`}
                            onClick={() => onClear(question.id)}
                          >
                            Clear
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="quiz-tool quiz-flag"
                          aria-pressed={isFlagged}
                          aria-label={`Flag question ${index + 1}`}
                          onClick={() => onFlag(question.id)}
                        >
                          <span aria-hidden="true">⚑</span> Flag
                        </button>
                      </div>
                    </div>
                    <QuestionImages item={question} />
                    <p className="quiz-prompt">
                      <MathText text={question.prompt} />
                    </p>
                    <QuestionField
                      question={question}
                      value={value}
                      onChange={(next) => onAnswer(question.id, next)}
                    />
                  </div>
                </li>
              )
            })}
          </ol>

          <div className={showConfirm ? 'quiz-bar pixel-panel is-confirming' : 'quiz-bar pixel-panel'}>
            {showConfirm ? (
              <div
                className="quiz-confirm"
                role="alert"
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setConfirming(false)
                }}
              >
                <p>
                  {unanswered} {unanswered === 1 ? 'question is' : 'questions are'} not
                  answered yet and will count as wrong.
                </p>
                <div className="quiz-bar-actions">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--ghost"
                    onClick={() => {
                      setConfirming(false)
                      goToUnanswered(-1)
                    }}
                  >
                    Answer them
                  </button>
                  <button type="submit" className="pixel-btn pixel-btn--gold" autoFocus>
                    Submit anyway
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="quiz-bar-progress">
                  <span className="quiz-progress">
                    <strong>{answered}</strong> of {questions.length} answered
                    {flagged.size > 0 ? ` · ${flagged.size} flagged` : ''}
                  </span>
                  <div className="pixel-progress" aria-hidden="true">
                    <span style={{ width: `${(answered / questions.length) * 100}%` }} />
                  </div>
                </div>
                <div className="quiz-bar-actions">
                  {unanswered > 0 ? (
                    <button
                      type="button"
                      className="pixel-btn pixel-btn--ghost"
                      onClick={() => goToUnanswered()}
                    >
                      Next unanswered
                    </button>
                  ) : null}
                  <button
                    ref={submitRef}
                    type="submit"
                    className="pixel-btn pixel-btn--gold"
                    disabled={submitting}
                  >
                    {submitting ? 'Checking answers…' : 'Submit quiz'}
                  </button>
                </div>
              </>
            )}
          </div>
        </form>
      </div>
    </>
  )
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'missed', label: 'Missed' },
  { id: 'correct', label: 'Correct' },
]

function QuizResults({ studySetId, result, saveStatus, signedIn, onRetakeMissed, onRetake }) {
  const [filter, setFilter] = useState('all')
  const numbered = result.results.map((entry, index) => ({ ...entry, number: index + 1 }))
  const missed = numbered.filter((entry) => !entry.correct)
  const counts = { all: numbered.length, missed: missed.length, correct: result.score }
  const shown =
    filter === 'missed' ? missed : filter === 'correct' ? numbered.filter((entry) => entry.correct) : numbered

  return (
    <>
      <section className="quiz-summary pixel-panel" aria-label="Your score">
        <p className="quiz-score" role="status">
          {result.score} / {result.total}
        </p>
        <div className="pixel-progress pixel-progress--score" aria-hidden="true">
          <span style={{ width: `${result.percent}%` }} />
        </div>
        <p className="quiz-percent">{result.percent}% correct</p>

        {!signedIn ? (
          <p className="quiz-note">Sign in to save your results and earn rewards.</p>
        ) : null}
        {saveStatus?.saved ? <p className="quiz-note">Result saved.</p> : null}
        {saveStatus?.rewards ? (
          <p className="quiz-note">
            Rewards earned: {saveStatus.rewards.xp} XP
            {saveStatus.rewards.xpBonus > 0
              ? ` (includes +${saveStatus.rewards.xpBonus} from your ${saveStatus.rewards.streakDays}-day streak)`
              : ''}{' '}
            and {saveStatus.rewards.currency} coins
            {saveStatus.rewards.coinBonus > 0
              ? ` (includes +${saveStatus.rewards.coinBonus} from your level bonus)`
              : ''}
            .
          </p>
        ) : null}
        {saveStatus?.errors.map((message) => (
          <p key={message} className="quiz-error" role="alert">
            {message}
          </p>
        ))}

        <div className="quiz-actions">
          {missed.length > 0 ? (
            <button type="button" className="pixel-btn pixel-btn--gold" onClick={onRetakeMissed}>
              Retake {missed.length} missed
            </button>
          ) : null}
          <button
            type="button"
            className={missed.length > 0 ? 'pixel-btn pixel-btn--ghost' : 'pixel-btn pixel-btn--gold'}
            onClick={onRetake}
          >
            Retake quiz
          </button>
          <Link className="pixel-btn pixel-btn--ghost" to={`/studysets/${studySetId}`}>
            Back to study set
          </Link>
        </div>
      </section>

      <div className="quiz-filter" role="group" aria-label="Show questions">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="quiz-filter-btn px-round"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label} <span className="quiz-filter-count">{counts[id]}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="quiz-note quiz-empty">
          {filter === 'missed' ? 'Nothing missed. Nice work!' : 'No correct answers this time.'}
        </p>
      ) : (
        <ol className="quiz-review">
          {shown.map(({ question, response, correct, acceptedByAi, number }) => (
            <li
              key={question.id}
              className={`quiz-item pixel-panel ${correct ? 'correct' : 'incorrect'}`}
            >
              <span className="card-number" aria-hidden="true">
                {number}
              </span>
              <div className="quiz-body">
                <div className="quiz-item-head">
                  <span className="quiz-type">{typeLabel(question.type)}</span>
                  <span className={correct ? 'quiz-verdict is-correct' : 'quiz-verdict is-wrong'}>
                    {correct ? (acceptedByAi ? 'Correct · accepted by AI' : 'Correct') : 'Missed'}
                  </span>
                </div>
                <QuestionImages item={question} />
                <p className="quiz-prompt">
                  <MathText text={question.prompt} />
                </p>
                <p className="quiz-yours">
                  Your answer: <MathText text={formatResponse(question, response)} />
                </p>
                {!correct ? (
                  <p className="quiz-correct">
                    Correct answer: <MathText text={formatCorrectAnswer(question)} />
                  </p>
                ) : differsFromKey(question, response) ? (
                  <p className="quiz-correct">
                    Answer key: <MathText text={formatCorrectAnswer(question)} />
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

function QuizSession({ studySet, allQuestions }) {
  const { session } = useAuth()
  const topRef = useRef(null)
  const [initial] = useState(() => {
    const restoredAttempt = restoreAttempt(readDraft(studySet.id), allQuestions)
    return restoredAttempt
      ? { attempt: restoredAttempt, restored: true }
      : { attempt: newAttempt(allQuestions), restored: false }
  })
  const [attempt, setAttempt] = useState(initial.attempt)
  const [restored, setRestored] = useState(initial.restored)
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [saveStatus, setSaveStatus] = useState(null)

  useEffect(() => {
    if (result) return
    if (hasProgress(attempt)) writeDraft(studySet.id, attempt)
    else clearDraft(studySet.id)
  }, [attempt, result, studySet.id])

  function updateResponses(update) {
    setAttempt((prev) => ({ ...prev, responses: update(prev.responses) }))
  }

  function startOver(onlyIds = null) {
    clearDraft(studySet.id)
    setAttempt(newAttempt(allQuestions, onlyIds))
    setResult(null)
    setSaveStatus(null)
    setRestored(false)
    scrollToElement(topRef.current, 'start')
  }

  async function handleSubmit() {
    if (submitting || result) return
    setSubmitting(true)

    const { questions, responses, completionId } = attempt
    const status = { saved: false, rewards: null, errors: [] }

    let scored = scoreQuiz(questions, responses)
    if (session && supabase) {
      try {
        scored = await recheckWithAi(scored)
      } catch (err) {
        console.error('AI answer check failed:', err)
        status.errors.push(
          'Could not check reworded answers with AI, so typed answers were graded on spelling only.',
        )
      }
    }
    clearDraft(studySet.id)
    setResult(scored)
    scrollToElement(topRef.current, 'start')

    if (session) {
      try {
        if (!supabase) {
          throw new Error('Supabase is not configured.')
        }

        const { error } = await supabase.from('game_attempts').insert({
          attempt_id: completionId,
          auth_user_id: session.user.id,
          study_set_id: studySet.id,
          study_set_title: studySet.title,
          mode_id: 'practice-quiz',
          score: scored.percent,
          correct: scored.score,
          total: scored.total,
          missed_questions: scored.results
            .filter(({ correct }) => !correct)
            .map(({ question, response }) => ({
              question: question.prompt,
              correctAnswer: formatCorrectAnswer(question),
              yourAnswer: formatResponse(question, response),
            })),
        })

        if (error) throw error
        status.saved = true
      } catch (err) {
        status.errors.push(`Could not save your practice quiz: ${err.message}`)
      }

      try {
        await recordQuizResult(scored.score, scored.total)
      } catch (err) {
        status.errors.push(`Could not update your quiz summary: ${err.message}`)
      }

      if (scored.score > 0) {
        try {
          const totals = await awardRewards('quiz', {}, completionId)
          status.rewards = rewardsEarned(totals, REWARD_AMOUNTS.quiz)
        } catch (err) {
          status.errors.push(`Could not award rewards: ${err.message}`)
        }
      }
    }

    setSaveStatus(status)
    setSubmitting(false)
  }

  return (
    <main className={result ? 'practice-quiz' : 'practice-quiz is-taking'}>
      <header className="quiz-head" ref={topRef}>
        <Link className="back-link" to={`/studysets/${studySet.id}`}>
          Back to study set
        </Link>
        <h1 className="pixel-heading quiz-title">
          <img className="pixel-icon" src={practiceQuizIcon} alt="" width={36} height={36} />
          {result ? 'Quiz results' : 'Practice Quiz'}
        </h1>
        <p className="card-count">
          {studySet.title} · {attempt.questions.length}{' '}
          {attempt.questions.length === 1 ? 'question' : 'questions'}
        </p>
      </header>

      {result ? (
        <QuizResults
          studySetId={studySet.id}
          result={result}
          saveStatus={saveStatus}
          signedIn={Boolean(session)}
          onRetake={() => startOver()}
          onRetakeMissed={() =>
            startOver(result.results.filter(({ correct }) => !correct).map(({ question }) => question.id))
          }
        />
      ) : (
        <QuizForm
          attempt={attempt}
          restored={restored}
          submitting={submitting}
          onAnswer={(id, value) => updateResponses((prev) => ({ ...prev, [id]: value }))}
          onClear={(id) =>
            updateResponses((prev) => {
              const next = { ...prev }
              delete next[id]
              return next
            })
          }
          onFlag={(id) =>
            setAttempt((prev) => ({
              ...prev,
              flagged: prev.flagged.includes(id)
                ? prev.flagged.filter((flaggedId) => flaggedId !== id)
                : [...prev.flagged, id],
            }))
          }
          onStartOver={() => startOver()}
          onSubmit={handleSubmit}
        />
      )}
    </main>
  )
}

function PracticeQuizPage() {
  const { id } = useParams()
  const { studySet, loading } = useStudySet(id)
  const allQuestions = useMemo(() => (studySet ? generateQuiz(studySet) : []), [studySet])

  if (loading) {
    return (
      <main className="practice-quiz">
        <p>Loading study set...</p>
      </main>
    )
  }

  if (!studySet) {
    return (
      <main className="practice-quiz">
        <p>Study set not found.</p>
        <Link to="/studysets">Back to library</Link>
      </main>
    )
  }

  if (allQuestions.length === 0) {
    return (
      <main className="practice-quiz">
        <h1 className="pixel-heading">{studySet.title}</h1>
        <p>This set has no questions that can be quizzed yet.</p>
        <Link to={`/studysets/${studySet.id}`}>Back to study set</Link>
      </main>
    )
  }

  return <QuizSession key={studySet.id} studySet={studySet} allQuestions={allQuestions} />
}

export default PracticeQuizPage
