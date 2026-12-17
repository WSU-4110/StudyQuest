import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { getPage } from '../lib/paging.js'
import Pager from '../components/Pager.jsx'
import { getGameMode } from '../Game-Page/gameModes.js'
import practiceIcon from '../assets/practice/practice-quiz.svg'
import './results.css'

const MAX_TIP_QUESTIONS = 10

export async function getTipsErrorMessage(error) {
  if (error?.name === 'FunctionsFetchError') {
    const cause = error.context
    if (cause?.name === 'AbortError') {
      return 'The request timed out. Please try again; if it keeps happening, check the study-tips function logs in Supabase.'
    }
    if (cause?.message) {
      return `The browser could not reach the study-tips function: ${cause.message}`
    }
  }

  const response = error?.context
  if (response instanceof Response) {
    try {
      const body = await response.clone().json()
      if (typeof body?.details === 'string') {
        return `${body.error ?? 'Tips request failed.'} ${body.details}`
      }
      if (typeof body?.error === 'string') return body.error
    } catch {
    }
  }

  return error?.message ?? 'Could not generate study tips.'
}

export function StudyTips({ attemptId, title, missedQuestions }) {
  const [state, setState] = useState({ status: 'idle', tips: [] })
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  useEffect(() => {
    if (state.status !== 'loading') return

    const startedAt = Date.now()
    const timerId = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000))
    }, 250)

    return () => clearInterval(timerId)
  }, [state.status])

  async function generateTips() {
    setElapsedSeconds(0)
    setState({ status: 'loading', tips: [] })

    try {
      if (!supabase) {
        throw new Error('Supabase is not configured.')
      }

      const missedToTip = missedQuestions.slice(0, MAX_TIP_QUESTIONS)
      const { data, error } = await supabase.functions.invoke('study-tips', {
        body: { missed: missedToTip },
        timeout: 35_000,
      })

      if (error) throw error
      if (
        !Array.isArray(data?.tips) ||
        data.tips.length < 2 ||
        data.tips.length > 3 ||
        data.tips.some((tip) => typeof tip !== 'string')
      ) {
        throw new Error('The tips service returned an invalid response.')
      }

      setState({ status: 'ready', tips: data.tips })
    } catch (error) {
      setState({
        status: 'error',
        tips: [],
        message: await getTipsErrorMessage(error),
      })
    }
  }

  // The results list leaves this out when nothing was missed; say so if it
  // is shown anyway.
  if (!missedQuestions?.length) {
    return (
      <p className="result-tips-note">
        No missed-question details were saved for this attempt.
      </p>
    )
  }

  // Before any tips are asked for, this is just a small button on the
  // result's own line, so the row stays one line tall.
  if (state.status === 'idle') {
    return (
      <button
        type="button"
        className="pixel-btn pixel-btn--ghost result-tips-btn"
        aria-label={`Generate tips for ${title}`}
        onClick={generateTips}
      >
        Get tips
      </button>
    )
  }

  return (
    <aside className="result-tips" aria-labelledby={`tips-${attemptId}`}>
      <h3 id={`tips-${attemptId}`}>Tips for this result</h3>
      {state.status === 'loading' && (
        <p role="status" aria-live="polite">
          Generating personalized tips... {elapsedSeconds}s
        </p>
      )}
      {state.status === 'error' && (
        <>
          <p role="alert">Couldn’t generate tips: {state.message}</p>
          <button type="button" className="pixel-btn pixel-btn--ghost result-tips-btn" onClick={generateTips}>
            Try again
          </button>
        </>
      )}
      {state.status === 'ready' && (
        <>
          <ul>
            {state.tips.map((tip, index) => (
              <li key={`${index}-${tip}`}>{tip}</li>
            ))}
          </ul>
          {missedQuestions.length > MAX_TIP_QUESTIONS && (
            <p>These takeaways summarize the first {MAX_TIP_QUESTIONS} missed questions.</p>
          )}
          <button type="button" className="pixel-btn pixel-btn--ghost result-tips-btn" onClick={generateTips}>
            Regenerate tips
          </button>
        </>
      )}
    </aside>
  )
}

// Turns a mode id like "speed-round" into "Speed Round".
function formatMode(modeId) {
  if (modeId === 'practice-quiz') return 'Practice quiz'
  return String(modeId ?? '')
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

// The player's saved game results, newest first. Shown in the Results tab
// on their profile.
function QuizResults({ plain = false }) {
  const { session, loading: authLoading } = useAuth()
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pageIndex, setPageIndex] = useState(0)

  useEffect(() => {
    if (authLoading) return

    let cancelled = false

    async function loadResults() {
      setLoading(true)
      setError('')

      try {
        if (!session) {
          throw new Error('Please sign in to see your game results.')
        }

        if (!supabase) {
          throw new Error('Supabase is not configured.')
        }

        const { data, error: queryError } = await supabase
          .from('game_attempts')
          .select(
            'attempt_id, study_set_title, mode_id, score, correct, total, completed_at, missed_questions',
          )
          .order('completed_at', { ascending: false })
          .limit(50)

        if (queryError) throw queryError

        if (!cancelled) setResults(data ?? [])
      } catch (err) {
        if (!cancelled) {
          setError(err.message ?? 'Could not load game results.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadResults()

    return () => {
      cancelled = true
    }
  }, [session, authLoading])

  if (authLoading || loading) {
    return (
      <p className="quiz-results-message" role="status">
        Loading results...
      </p>
    )
  }

  if (error) {
    return (
      <p className="quiz-results-error px-round" role="alert">
        {error}
      </p>
    )
  }

  if (results.length === 0) {
    return (
      <p className="quiz-results-message">
        No game results saved yet. Finish a quiz or game and it will show up here.
      </p>
    )
  }

  // 4 results per page. Results on other pages stay mounted but hidden, so
  // tips you already generated are still there when you come back.
  const currentPage = getPage(results, pageIndex)
  const shown = new Set(currentPage.items.map((result) => result.attempt_id))

  return (
    <>
      <ol className="quiz-results-list">
        {results.map((result) => (
          <li
            key={result.attempt_id}
            className={`quiz-result${plain ? ' px-round' : ''}`}
            hidden={!shown.has(result.attempt_id)}
          >
            <img
              className="quiz-result-icon"
              src={getGameMode(result.mode_id)?.icon ?? practiceIcon}
              alt=""
            />
            <div className="quiz-result-body">
              <div className="quiz-result-head">
                <h3>{result.study_set_title}</h3>
                <span className="quiz-result-score">
                  {result.correct}/{result.total}
                </span>
              </div>
              {/* Meta on the left, the tips button on the right. Tips that
                  have been asked for wrap onto their own full-width line. */}
              <div className="quiz-result-sub">
                <p className="quiz-result-meta">
                  {formatMode(result.mode_id)}
                  {result.score != null && ` \u00B7 ${result.score} points`}
                  {' \u00B7 '}
                  <time dateTime={result.completed_at}>
                    {new Date(result.completed_at).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </time>
                </p>
                {/* Tips only make sense when some questions were missed. */}
                {Array.isArray(result.missed_questions) &&
                  result.missed_questions.length > 0 && (
                    <StudyTips
                      attemptId={result.attempt_id}
                      title={result.study_set_title}
                      missedQuestions={result.missed_questions}
                    />
                  )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <Pager
        label="Results"
        page={currentPage.page}
        pageCount={currentPage.pageCount}
        onChange={setPageIndex}
      />
    </>
  )
}

export default QuizResults
