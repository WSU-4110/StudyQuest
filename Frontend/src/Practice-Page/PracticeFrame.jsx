import { Fragment, useMemo } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { toQuestions } from '../Game-Page/gameEngine.js'
import { useStudySet } from '../Study-Set-Page/StudySetContext.jsx'

function PracticeFrame({ title, icon, focusable = false, children }) {
  const { id } = useParams()
  const { studySet, loading } = useStudySet(id)
  const location = useLocation()
  const only = focusable ? location.state?.only : null
  const questions = useMemo(() => {
    const all = toQuestions(studySet?.cards)
    if (!Array.isArray(only) || only.length === 0) return all
    const picked = all.filter((question) => only.includes(question.id))
    return picked.length > 0 ? picked : all
  }, [studySet, only])
  const focused = Array.isArray(only) && questions.length < toQuestions(studySet?.cards).length

  if (loading) {
    return (
      <main className="practice-page">
        <p className="practice-note">Loading study set…</p>
      </main>
    )
  }

  if (!studySet) {
    return (
      <main className="practice-page">
        <p className="practice-note">Study set not found.</p>
        <Link className="back-link" to="/studysets">
          Back to library
        </Link>
      </main>
    )
  }

  return (
    <main className="practice-page">
      <header className="practice-head">
        <Link className="back-link" to={`/studysets/${studySet.id}`}>
          Back to study set
        </Link>
        <h1 className="pixel-heading practice-title">
          <img className="pixel-icon" src={icon} alt="" width={36} height={36} />
          {title}
        </h1>
        <p className="practice-subtitle">{studySet.title}</p>
        {focused ? (
          <p className="practice-focus">
            Just the {questions.length} {questions.length === 1 ? 'card' : 'cards'} you picked.{' '}
            <Link to={location.pathname} replace state={null}>
              Use every card
            </Link>
          </p>
        ) : null}
      </header>

      {questions.length === 0 ? (
        <p className="practice-note">
          This set has no cards to practice yet. Add a question with its answer
          to get started.
        </p>
      ) : (
        <Fragment key={focused ? only.join(',') : 'all'}>
          {children(studySet, questions)}
        </Fragment>
      )}
    </main>
  )
}

export default PracticeFrame
