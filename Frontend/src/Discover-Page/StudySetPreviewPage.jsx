import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStudySets } from '../Study-Set-Page/StudySetContext.jsx'
import { getStudySetPreview, visibilityLabel } from '../lib/studySets.js'
import './Discover.css'

function StudySetPreviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { cloneStudySet } = useStudySets()
  const [state, setState] = useState({ id: null, preview: null, error: '' })
  const [cloning, setCloning] = useState(false)
  const [cloneError, setCloneError] = useState('')

  useEffect(() => {
    let active = true
    setCloneError('')

    getStudySetPreview(id)
      .then((preview) => {
        if (active) setState({ id, preview, error: '' })
      })
      .catch((err) => {
        if (active) {
          setState({
            id,
            preview: null,
            error: err.message ?? 'Could not load this study set.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [id])

  async function handleClone() {
    setCloning(true)
    setCloneError('')
    try {
      const copy = await cloneStudySet(id)
      navigate(`/studysets/${copy.id}`)
    } catch (err) {
      setCloneError(err.message ?? 'Could not clone this study set.')
      setCloning(false)
    }
  }

  const loaded = state.id === id
  const { preview, error } = loaded ? state : { preview: null, error: '' }

  if (!loaded) {
    return (
      <main className="study-set-preview">
        <p>Loading study set…</p>
      </main>
    )
  }

  if (error || !preview) {
    return (
      <main className="study-set-preview">
        <p>{error || "This study set doesn't exist or isn't shared with you."}</p>
        <Link to="/discover">Back to Discover</Link>
      </main>
    )
  }

  return (
    <main className="study-set-preview">
      <div className="preview-top">
        <Link to="/discover">Back to Discover</Link>
      </div>

      <h1 className="pixel-heading">{preview.title}</h1>
      <p className="preview-creator">
        By {preview.isOwner ? 'you' : preview.creator}
        {preview.subject ? ` · ${preview.subject}` : ''}
        {preview.visibility !== 'public'
          ? ` · ${visibilityLabel(preview.visibility)}`
          : ''}
      </p>

      <dl className="preview-stats">
        <div className="pixel-panel">
          <dt>Questions</dt>
          <dd>{preview.questionCount}</dd>
        </div>
        <div className="pixel-panel">
          <dt>Plays</dt>
          <dd>{preview.playCount}</dd>
        </div>
      </dl>

      {preview.tags.length > 0 ? (
        <ul className="discover-tags" aria-label="Tags">
          {preview.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      ) : null}

      <div className="preview-actions">
        {preview.questionCount > 0 ? (
          <Link
            className="preview-button pixel-btn pixel-btn--gold"
            to={`/studysets/${preview.id}`}
          >
            Play
          </Link>
        ) : null}
        {preview.isOwner ? (
          <Link
            className="preview-button pixel-btn pixel-btn--ghost"
            to={`/studysets/${preview.id}/edit`}
          >
            Edit
          </Link>
        ) : (
          <button
            type="button"
            className="preview-button pixel-btn pixel-btn--ghost"
            onClick={handleClone}
            disabled={cloning}
          >
            {cloning ? 'Cloning…' : 'Clone to my library'}
          </button>
        )}
      </div>

      {preview.questionCount === 0 ? (
        <p className="preview-message">This set has no questions yet.</p>
      ) : null}
      {cloneError ? (
        <p className="preview-message discover-error">{cloneError}</p>
      ) : null}
    </main>
  )
}

export default StudySetPreviewPage
