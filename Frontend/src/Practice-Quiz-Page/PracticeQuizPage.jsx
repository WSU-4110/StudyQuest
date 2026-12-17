import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import {
  MathField,
  MathToolsButton,
  MathToolsPanel,
  MathToolsProvider,
} from '../components/MathTools.jsx'
import MathText from '../components/MathText.jsx'
import QuestionImage from '../components/QuestionImage.jsx'
import { fitsAiLimits, gradeAnswersWithAi, MAX_AI_GRADED } from '../lib/gradeAnswers.js'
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
import './PracticeQuizPage.css'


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

function QuestionField({ question, value, onChange }) {
  const name = `question-${question.id}`

  if (question.type === 'true_false') {
    return (
      <div className="quiz-choices">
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
    <MathField
      className="quiz-text-input px-round"
      value={value ?? ''}
      onChange={onChange}
      placeholder="Type your answer"
      aria-label="Your answer"
      autoComplete="off"
    />
  )
}

function PracticeQuizPage() {
  const { id } = useParams()
  const { session } = useAuth()
  const { studySet, loading } = useStudySet(id)
  const [completionId, setCompletionId] = useState(() => crypto.randomUUID())

  const [attempt, setAttempt] = useState(0)
  const [responses, setResponses] = useState({})
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [saveStatus, setSaveStatus] = useState(null) // { saved, rewards, errors[] }

  // Re-generated (and re-shuffled) only when the set changes or on retake.
  const questions = useMemo(
    () => (studySet ? generateQuiz(studySet, { shuffle: true }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [studySet, attempt],
  )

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

  if (questions.length === 0) {
    return (
      <main className="practice-quiz">
        <h1 className="pixel-heading">{studySet.title}</h1>
        <p>This set has no questions that can be quizzed yet.</p>
        <Link to={`/studysets/${studySet.id}`}>Back to study set</Link>
      </main>
    )
  }

  const answeredCount = questions.filter((q) => {
    const value = responses[q.id]
    if (q.type === 'multiple_choice') return (value ?? []).length > 0
    if (q.type === 'true_false') return typeof value === 'boolean'
    return String(value ?? '').trim() !== ''
  }).length
  const hasTypedAnswers = questions.some((q) => q.type === 'short_answer')

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || result) return
    setSubmitting(true)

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
    setResult(scored)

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
          await awardRewards('quiz', {}, completionId)
          status.rewards = REWARD_AMOUNTS.quiz
        } catch (err) {
          status.errors.push(`Could not award rewards: ${err.message}`)
        }
      }
    }

    setSaveStatus(status)
    setSubmitting(false)
  }

  function handleRetake() {
    setCompletionId(crypto.randomUUID())
    setResponses({})
    setResult(null)
    setSaveStatus(null)
    setAttempt((n) => n + 1)
  }

  if (result) {
    return (
      <main className="practice-quiz">
        <Link className="back-link" to={`/studysets/${studySet.id}`}>
          Back to study set
        </Link>
        <h1 className="pixel-heading">{studySet.title}</h1>
        <p className="quiz-score" role="status">
          Score: {result.score} / {result.total} ({result.percent}%)
        </p>

        {!session ? (
          <p className="quiz-note">
            Sign in to save your results and earn rewards.
          </p>
        ) : null}
        {saveStatus?.saved ? (
          <p className="quiz-note">Result saved.</p>
        ) : null}
        {saveStatus?.rewards ? (
          <p className="quiz-note">
            Rewards earned: {saveStatus.rewards.xp} XP and{' '}
            {saveStatus.rewards.currency} coins.
          </p>
        ) : null}
        {saveStatus?.errors.map((message) => (
          <p key={message} className="quiz-error" role="alert">
            {message}
          </p>
        ))}

        <ol className="quiz-review">
          {result.results.map(({ question, response, correct, acceptedByAi }, index) => (
            <li
              key={question.id}
              className={`quiz-item pixel-panel ${correct ? 'correct' : 'incorrect'}`}
            >
              <span className="card-number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="quiz-body">
                <QuestionImage path={question.imagePath} />
                <p className="quiz-prompt">
                  <MathText text={question.prompt} />
                </p>
                <p className="quiz-yours">
                  Your answer: <MathText text={formatResponse(question, response)} />{' '}
                  <strong>
                    {correct
                      ? acceptedByAi
                        ? '(Correct, accepted by AI)'
                        : '(Correct)'
                      : '(Incorrect)'}
                  </strong>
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

        <div className="quiz-actions">
          <button
            type="button"
            className="pixel-btn pixel-btn--gold"
            onClick={handleRetake}
          >
            Retake quiz
          </button>
          <Link className="pixel-btn pixel-btn--ghost" to="/studysets">
            Back to library
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="practice-quiz">
      <Link className="back-link" to={`/studysets/${studySet.id}`}>
        Back to study set
      </Link>
      <h1 className="pixel-heading">Practice quiz: {studySet.title}</h1>
      <p className="card-count">
        {questions.length} {questions.length === 1 ? 'question' : 'questions'}
      </p>

      <MathToolsProvider>
        <form onSubmit={handleSubmit}>
          <ol className="quiz-list">
            {questions.map((question, index) => (
              <li key={question.id} className="quiz-item pixel-panel">
                <span className="card-number" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="quiz-body">
                  <QuestionImage path={question.imagePath} />
                  <p className="quiz-prompt">
                    <MathText text={question.prompt} />
                  </p>
                  <QuestionField
                    question={question}
                    value={responses[question.id]}
                    onChange={(value) =>
                      setResponses((prev) => ({ ...prev, [question.id]: value }))
                    }
                  />
                </div>
              </li>
            ))}
          </ol>

          <div className="quiz-actions">
            {hasTypedAnswers ? (
              <MathToolsPanel hint="Click in an answer box, then pick a symbol." />
            ) : null}
            <button
              type="submit"
              className="pixel-btn pixel-btn--gold"
              disabled={submitting}
            >
              {submitting ? 'Checking answers...' : 'Submit quiz'}
            </button>
            <span className="quiz-progress">
              {answeredCount} of {questions.length} answered
            </span>
            {hasTypedAnswers ? (
              <MathToolsButton className="pixel-btn pixel-btn--ghost quiz-math-btn" />
            ) : null}
          </div>
        </form>
      </MathToolsProvider>
    </main>
  )
}

export default PracticeQuizPage