import { useRef, useState } from 'react'
import { ACCEPT } from '../lib/extractFile.js'
import {
  generateCardsFromFile,
  MAX_COUNT,
  parseCount,
} from '../lib/generateQuestions.js'

// Upload panel for the Create and Edit pages. It only produces cards; the page's own
// editor handles review/edit/remove and saving.
function GenerateFromFile({ disabled, editing = false, userId = null, onGenerated }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [countText, setCountText] = useState('10')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  async function handleGenerate() {
    const count = parseCount(countText)
    if (!file) return
    if (count === null) {
      setIsError(true)
      setMessage(`Choose between 1 and ${MAX_COUNT} questions.`)
      return
    }
    setBusy(true)
    setMessage('Reading your file and generating questions…')
    setIsError(false)

    try {
      const result = await generateCardsFromFile(
        file,
        count,
        (done, total) => setMessage(`Generating questions… ${done} of ${total} done`),
        { userId, onStatus: setMessage },
      )
      onGenerated(result)
      const where = editing ? 'to the end of this set' : 'below'
      const added = `Added ${result.cards.length} questions ${where}. Review, edit or remove them, then click ${editing ? 'Save changes' : 'Create'}.`
      if (result.warning) {
        setIsError(true)
        setMessage(`${result.warning} ${added}`)
      } else if (result.cards.length < count) {
        setMessage(
          `Only ${result.cards.length} different questions could be made from this file. ${added}`,
        )
      } else {
        setMessage(added)
      }
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
    } catch (err) {
      setIsError(true)
      setMessage(err.message ?? 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="generate-panel pixel-panel" aria-labelledby="generate-heading">
      <h2 id="generate-heading">
        {editing ? 'Add more questions from a file' : 'Generate questions from a file'}
      </h2>
      <p className="generate-hint">
        Upload a PDF, Word (.docx) file, or photo of your notes (max 10 MB).
      </p>

      {disabled ? (
        <p className="form-message">Log in to generate questions from a file.</p>
      ) : (
        <div className="generate-controls">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            aria-label="Study material file"
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setMessage('')
            }}
          />
          <label className="generate-count">
            Questions
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max={MAX_COUNT}
              step="1"
              value={countText}
              disabled={busy}
              onChange={(e) => {
                setCountText(e.target.value)
                setMessage('')
              }}
            />
          </label>
          <button
            type="button"
            className="pixel-btn"
            onClick={handleGenerate}
            disabled={!file || busy}
          >
            {busy ? 'Generating…' : 'Generate'}
          </button>
        </div>
      )}

      {message ? (
        <p
          className={isError ? 'form-error' : 'form-message'}
          role={isError ? 'alert' : 'status'}
        >
          {message}
        </p>
      ) : null}
    </section>
  )
}

export default GenerateFromFile
