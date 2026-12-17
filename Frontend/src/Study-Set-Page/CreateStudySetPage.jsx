import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from './StudySetContext.jsx'
import GenerateFromFile from './GenerateFromFile.jsx'
import VisibilityToggle from './VisibilityToggle.jsx'
import MathInput from '../components/MathInput.jsx'
import { cleanMathText } from '../lib/mathMarkup.js'
import QuestionImage from '../components/QuestionImage.jsx'
import {
  QUESTION_IMAGE_ACCEPT,
  uploadQuestionImage,
} from '../lib/questionImages.js'
import {
  DEFAULT_VISIBILITY,
  formatTags,
  MAX_TAGS,
  parseTags,
} from '../lib/studySets.js'
import './CreateStudySetPage.css'

const CARD_TYPES = [
  { value: 'short_answer', label: 'Short' },
  { value: 'multiple_choice', label: 'Multiple choice' },
  { value: 'true_false', label: 'True / false' },
]

function createEmptyCard(type = 'short_answer') {
  const base = { id: crypto.randomUUID(), question: '', type }

  if (type === 'multiple_choice') {
    return { ...base, options: ['', ''], correctIndexes: [0] }
  }

  if (type === 'true_false') {
    return { ...base, answer: true }
  }

  return { ...base, answer: '' }
}

function fieldsForType(type) {
  if (type === 'multiple_choice') {
    return {
      options: ['', ''],
      correctIndexes: [0],
      answer: undefined,
    }
  }

  if (type === 'true_false') {
    return {
      answer: true,
      options: undefined,
      correctIndexes: undefined,
    }
  }

  return {
    answer: '',
    options: undefined,
    correctIndexes: undefined,
  }
}

function isCardComplete(card) {
  if (!card.question.trim()) return false

  if (card.type === 'multiple_choice') {
    const filled = card.options
      .map((option, index) => ({ text: option.trim(), index }))
      .filter((option) => option.text)

    if (filled.length < 2) return false

    const correctIndexes = card.correctIndexes ?? []
    return correctIndexes.some((index) => card.options[index]?.trim())
  }

  if (card.type === 'true_false') {
    return typeof card.answer === 'boolean'
  }

  return Boolean(String(card.answer ?? '').trim())
}

function serializeCard(card) {
  const question = card.question.trim()
  const image = card.imagePath ? { imagePath: card.imagePath } : {}

  if (card.type === 'multiple_choice') {
    const options = card.options.map((option) => option.trim())
    const filledIndexes = options
      .map((text, index) => ({ text, index }))
      .filter((option) => option.text)
      .map((option) => option.index)

    const remappedOptions = filledIndexes.map((index) => options[index])
    const correctIndexes = (card.correctIndexes ?? [])
      .map((oldIndex) =>
        filledIndexes.findIndex((filledIndex) => filledIndex === oldIndex),
      )
      .filter((index) => index >= 0)
      .sort((a, b) => a - b)

    return {
      type: 'multiple_choice',
      question,
      options: remappedOptions,
      correctIndexes:
        correctIndexes.length > 0 ? correctIndexes : [0],
      ...image,
    }
  }

  if (card.type === 'true_false') {
    return {
      type: 'true_false',
      question,
      answer: Boolean(card.answer),
      ...image,
    }
  }

  return {
    type: 'short_answer',
    question,
    answer: String(card.answer ?? '').trim(),
    ...image,
  }
}

// Generated and saved cards both come through here, so math Gemini wrote
// badly is repaired before it is edited or saved again.
function hydrateCard(card) {
  const type = card.type ?? 'short_answer'
  const question = cleanMathText(card.question ?? '')
  const id = crypto.randomUUID()
  const image = card.imagePath ? { imagePath: card.imagePath } : {}

  if (type === 'multiple_choice') {
    const options =
      Array.isArray(card.options) && card.options.length >= 2
        ? card.options.map(cleanMathText)
        : ['', '']
    const correctIndexes = Array.isArray(card.correctIndexes)
      ? [...card.correctIndexes]
      : typeof card.correctIndex === 'number'
        ? [card.correctIndex]
        : [0]

    return { id, type, question, options, correctIndexes, ...image }
  }

  if (type === 'true_false') {
    return {
      id,
      type,
      question,
      answer: Boolean(card.answer),
      ...image,
    }
  }

  return {
    id,
    type: 'short_answer',
    question,
    answer: cleanMathText(card.answer ?? ''),
    ...image,
  }
}

function CreateStudySetPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const {
    addStudySet,
    updateStudySet,
    getStudySet,
    isOwnStudySet,
    isPersisted,
    loading: setsLoading,
    error: syncError,
  } = useStudySets()
  const isEditing = Boolean(id)
  // Only your own sets can be edited; someone else's set has to be cloned.
  const existingSet = isEditing && isOwnStudySet(id) ? getStudySet(id) : null

  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [visibility, setVisibility] = useState(DEFAULT_VISIBILITY)
  const [cards, setCards] = useState(() => [
    createEmptyCard(),
    createEmptyCard(),
    createEmptyCard(),
  ])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) {
      setTitle('')
      setSubject('')
      setTagsText('')
      setVisibility(DEFAULT_VISIBILITY)
      setCards([createEmptyCard(), createEmptyCard(), createEmptyCard()])
      setError('')
      return
    }

    const studySet = existingSet
    if (!studySet) return

    setTitle(studySet.title)
    setSubject(studySet.subject ?? '')
    setTagsText(formatTags(studySet.tags))
    setVisibility(studySet.visibility ?? DEFAULT_VISIBILITY)
    setCards(
      studySet.cards.length > 0
        ? studySet.cards.map(hydrateCard)
        : [createEmptyCard()],
    )
    setError('')
    // existingSet?.id too: on a direct visit to the edit page, your sets
    // finish loading after the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, existingSet?.id])

  function updateCard(id, field, value) {
    setCardFields(id, { [field]: value })
  }

  function setCardFields(id, fields) {
    setCards((prev) =>
      prev.map((card) => (card.id === id ? { ...card, ...fields } : card)),
    )
  }

  async function handleImagePick(cardId, file) {
    if (!file) return
    setCardFields(cardId, { imageUploading: true, imageError: '' })
    try {
      const path = await uploadQuestionImage(file, session?.user?.id)
      setCardFields(cardId, { imagePath: path, imageUploading: false })
    } catch (err) {
      setCardFields(cardId, { imageUploading: false, imageError: err.message })
    }
  }

  function changeCardType(id, type) {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id
          ? {
              id: card.id,
              question: card.question,
              imagePath: card.imagePath,
              type,
              ...fieldsForType(type),
            }
          : card,
      ),
    )
  }

  function updateOption(cardId, optionIndex, value) {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card
        const options = card.options.map((option, index) =>
          index === optionIndex ? value : option,
        )
        return { ...card, options }
      }),
    )
  }

  function addOption(cardId) {
    setCards((prev) =>
      prev.map((card) =>
        card.id === cardId
          ? { ...card, options: [...card.options, ''] }
          : card,
      ),
    )
  }

  function toggleCorrectOption(cardId, optionIndex) {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card

        const current = card.correctIndexes ?? []
        const isSelected = current.includes(optionIndex)
        const correctIndexes = isSelected
          ? current.filter((index) => index !== optionIndex)
          : [...current, optionIndex].sort((a, b) => a - b)

        return { ...card, correctIndexes }
      }),
    )
  }

  function removeOption(cardId, optionIndex) {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId || card.options.length <= 2) return card

        const options = card.options.filter((_, index) => index !== optionIndex)
        const correctIndexes = (card.correctIndexes ?? [])
          .filter((index) => index !== optionIndex)
          .map((index) => (index > optionIndex ? index - 1 : index))

        return {
          ...card,
          options,
          correctIndexes:
            correctIndexes.length > 0 ? correctIndexes : [0],
        }
      }),
    )
  }

  function handleGenerated({ title: suggestedTitle, cards: generated }) {
    // Keep anything the user already typed; drop untouched blank starter cards.
    setCards((prev) => [
      ...prev.filter((card) => card.question.trim()),
      ...generated.map(hydrateCard),
    ])
    if (!title.trim() && suggestedTitle) setTitle(suggestedTitle)
  }

  function addCard() {
    setCards((prev) => [...prev, createEmptyCard()])
  }

  function removeCard(id) {
    setCards((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((card) => card.id !== id)
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const trimmedTitle = title.trim()
    const filledCards = cards.filter(isCardComplete)

    if (cards.some((card) => card.imageUploading)) {
      setError('Wait for your pictures to finish uploading.')
      return
    }

    if (!trimmedTitle) {
      setError('Enter a study set title.')
      return
    }

    if (filledCards.length === 0) {
      setError(
        'Add at least one complete card. Multiple choice needs a question, two filled options, and at least one correct choice.',
      )
      return
    }

    const payload = {
      title: trimmedTitle,
      cards: filledCards.map(serializeCard),
      subject: subject.trim(),
      tags: parseTags(tagsText),
      visibility,
    }

    if (isEditing) {
      updateStudySet(id, payload)
      navigate(`/studysets/${id}`)
      return
    }

    addStudySet(payload)
    navigate('/studysets')
  }

  if (isEditing && setsLoading) {
    return (
      <main className="create-study-set">
        <p>Loading study set…</p>
      </main>
    )
  }

  if (isEditing && !existingSet) {
    return (
      <main className="create-study-set">
        <p>Study set not found.</p>
        <Link to="/studysets">Back to library</Link>
      </main>
    )
  }

  return (
    <main className="create-study-set">
      <h1 className="pixel-heading">{isEditing ? 'Edit study set' : 'Create a study set'}</h1>

      {!session ? (
        <p className="form-message">
          You are not signed in. Sets stay on this device only until you{' '}
          <Link to="/login">log in</Link>.
        </p>
      ) : null}

      {session && !isPersisted && syncError ? (
        <p className="form-error">{syncError}</p>
      ) : null}

      {!isEditing ? (
        <GenerateFromFile disabled={!session} onGenerated={handleGenerated} />
      ) : null}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="study-set-title">Title</label>
          <input
            id="study-set-title"
            type="text"
            className="px-round"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter a title"
            autoComplete="off"
          />
        </div>

        <div className="set-details-row">
          <div className="field">
            <label htmlFor="study-set-subject">Subject (optional)</label>
            <input
              id="study-set-subject"
              type="text"
              className="px-round"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Biology"
              maxLength={80}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="study-set-tags">Tags (optional)</label>
            <input
              id="study-set-tags"
              type="text"
              className="px-round"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. cells, exam 2"
              aria-describedby="study-set-tags-hint"
              autoComplete="off"
            />
            <p id="study-set-tags-hint" className="field-hint">
              Separate tags with commas, up to {MAX_TAGS}.
            </p>
          </div>
        </div>

        <VisibilityToggle
          value={visibility}
          onChange={setVisibility}
          disabled={!session}
        />

        <ol className="card-list">
          {cards.map((card, index) => (
            <li key={card.id} className="card-row pixel-panel">
              <div className="card-header">
                <span className="card-number" aria-hidden="true">
                  {index + 1}
                </span>
                <div
                  className="card-type-chips"
                  role="group"
                  aria-label={`Card ${index + 1} type`}
                >
                  {CARD_TYPES.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      className={
                        card.type === type.value
                          ? 'type-chip px-round active'
                          : 'type-chip px-round'
                      }
                      aria-pressed={card.type === type.value}
                      onClick={() => changeCardType(card.id, type.value)}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="remove-btn pixel-btn pixel-btn--ghost"
                  onClick={() => removeCard(card.id)}
                  disabled={cards.length <= 1}
                >
                  Remove
                </button>
              </div>

              <div className="card-fields">
                {session ? (
                  <div className="card-image">
                    {card.imagePath ? (
                      <QuestionImage path={card.imagePath} />
                    ) : null}
                    <div className="card-image-actions">
                      <input
                        id={`image-${card.id}`}
                        type="file"
                        accept={QUESTION_IMAGE_ACCEPT}
                        hidden
                        onChange={(e) => {
                          handleImagePick(card.id, e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                      <button
                        type="button"
                        className="pixel-btn pixel-btn--ghost"
                        disabled={card.imageUploading}
                        onClick={() =>
                          document.getElementById(`image-${card.id}`)?.click()
                        }
                      >
                        {card.imageUploading
                          ? 'Uploading…'
                          : card.imagePath
                            ? 'Change picture'
                            : 'Add picture'}
                      </button>
                      {card.imagePath && !card.imageUploading ? (
                        <button
                          type="button"
                          className="pixel-btn pixel-btn--ghost"
                          onClick={() => updateCard(card.id, 'imagePath', undefined)}
                        >
                          Remove picture
                        </button>
                      ) : null}
                    </div>
                    {card.imageError ? (
                      <p className="form-error" role="alert">
                        {card.imageError}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="field">
                  <label htmlFor={`question-${card.id}`}>Question</label>
                  <MathInput
                    id={`question-${card.id}`}
                    className="px-round"
                    value={card.question}
                    onChange={(value) => updateCard(card.id, 'question', value)}
                    placeholder="Enter a question"
                    autoComplete="off"
                  />
                </div>

                {card.type === 'short_answer' ? (
                  <div className="field">
                    <label htmlFor={`answer-${card.id}`}>Answer</label>
                    <MathInput
                      id={`answer-${card.id}`}
                      className="px-round"
                      value={card.answer}
                      onChange={(value) => updateCard(card.id, 'answer', value)}
                      placeholder="Enter an answer"
                      autoComplete="off"
                    />
                  </div>
                ) : null}

                {card.type === 'true_false' ? (
                  <fieldset className="tf-fieldset">
                    <legend>Correct answer</legend>
                    <label className="choice-row">
                      <input
                        type="radio"
                        name={`tf-${card.id}`}
                        checked={card.answer === true}
                        onChange={() => updateCard(card.id, 'answer', true)}
                      />
                      True
                    </label>
                    <label className="choice-row">
                      <input
                        type="radio"
                        name={`tf-${card.id}`}
                        checked={card.answer === false}
                        onChange={() => updateCard(card.id, 'answer', false)}
                      />
                      False
                    </label>
                  </fieldset>
                ) : null}

                {card.type === 'multiple_choice' ? (
                  <div className="mc-options">
                    <p className="mc-label">
                      Options — check all that are correct
                    </p>
                    <ul className="option-list">
                      {card.options.map((option, optionIndex) => (
                        <li key={`${card.id}-option-${optionIndex}`}>
                          <label className="choice-row option-row">
                            <input
                              type="checkbox"
                              checked={(card.correctIndexes ?? []).includes(
                                optionIndex,
                              )}
                              onChange={() =>
                                toggleCorrectOption(card.id, optionIndex)
                              }
                              aria-label={`Mark option ${optionIndex + 1} as correct`}
                            />
                            <MathInput
                              className="px-round"
                              value={option}
                              onChange={(value) =>
                                updateOption(card.id, optionIndex, value)
                              }
                              placeholder={`Option ${optionIndex + 1}`}
                              aria-label={`Option ${optionIndex + 1}`}
                              autoComplete="off"
                            />
                          </label>
                          <button
                            type="button"
                            className="remove-option-btn pixel-btn pixel-btn--ghost"
                            onClick={() => removeOption(card.id, optionIndex)}
                            disabled={card.options.length <= 2}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="add-option-btn pixel-btn pixel-btn--ghost"
                      onClick={() => addOption(card.id)}
                    >
                      + Add option
                    </button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        <div className="actions">
          <button type="button" className="pixel-btn pixel-btn--ghost" onClick={addCard}>
            + Add card
          </button>
          <button type="submit" className="pixel-btn pixel-btn--gold">
            {isEditing ? 'Save changes' : 'Create'}
          </button>
        </div>

        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </main>
  )
}

export default CreateStudySetPage
