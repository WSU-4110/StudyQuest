import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toQuestions } from '../Game-Page/gameEngine.js'
import { useStudySet } from '../Study-Set-Page/StudySetContext.jsx'

function PracticeFrame({ title, icon, children }) {
  const { id } = useParams()
  const { studySet, loading } = useStudySet(id)
  const questions = useMemo(() => toQuestions(studySet?.cards), [studySet])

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
      </header>

      {questions.length === 0 ? (
        <p className="practice-note">
          This set has no cards to practice yet. Add a question with its answer
          to get started.
        </p>
      ) : (
        children(studySet, questions)
      )}
    </main>
  )
}

export default PracticeFrame
