import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from './StudySetContext.jsx'
import GenerateFromFile from './GenerateFromFile.jsx'
import VisibilityToggle from './VisibilityToggle.jsx'
import {
  MathField,
  MathToolsButton,
  MathToolsPanel,
  MathToolsProvider,
} from '../components/MathTools.jsx'
import { cleanMathText } from '../lib/mathMarkup.js'
import {
  cardProblem,
  describeUnfinished,
  isCardBlank,
  moveItem,
} from '../lib/cardEditing.js'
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

const isCardComplete = (card) => cardProblem(card) === null

const SAVE_SHORTCUT =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)
    ? '⌘+Enter'
    : 'Ctrl+Enter'

// What the form holds, for telling whether anything changed since it opened.
function snapshotOf({ title, subject, tagsText, visibility, cards }) {
  return JSON.stringify({
    title: title.trim(),
    subject: subject.trim(),
    tags: parseTags(tagsText),
    visibility,
    cards: cards.filter((card) => !isCardBlank(card)).map(serializeCard),
  })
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
  // Cards the last save attempt flagged as unfinished.
  const [flaggedIds, setFlaggedIds] = useState([])
  // { id } of the element to focus after the next render. A new object each
  // time, so asking for the same element twice still works.
  const [focusTarget, setFocusTarget] = useState(null)
  const [baseline, setBaseline] = useState(null)
  const formRef = useRef(null)

  useEffect(() => {
    let values
    if (!id) {
      values = {
        title: '',
        subject: '',
        tagsText: '',
        visibility: DEFAULT_VISIBILITY,
        cards: [createEmptyCard(), createEmptyCard(), createEmptyCard()],
      }
    } else if (existingSet) {
      values = {
        title: existingSet.title,
        subject: existingSet.subject ?? '',
        tagsText: formatTags(existingSet.tags),
        visibility: existingSet.visibility ?? DEFAULT_VISIBILITY,
        cards:
          existingSet.cards.length > 0
            ? existingSet.cards.map(hydrateCard)
            : [createEmptyCard()],
      }
    } else {
      return
    }

    setTitle(values.title)
    setSubject(values.subject)
    setTagsText(values.tagsText)
    setVisibility(values.visibility)
    setCards(values.cards)
    setError('')
    setFlaggedIds([])
    setBaseline(snapshotOf(values))
    // existingSet?.id too: on a direct visit to the edit page, your sets
    // finish loading after the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, existingSet?.id])

  const dirty =
    baseline !== null &&
    snapshotOf({ title, subject, tagsText, visibility, cards }) !== baseline

  // Closing or reloading the tab asks first when there are unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined
    function warn(event) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    const element = focusTarget && document.getElementById(focusTarget.id)
    if (!element) return
    element.focus()
    element.scrollIntoView?.({ block: 'nearest' })
  }, [focusTarget])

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
    const card = createEmptyCard()
    setCards((prev) => [...prev, card])
    setFocusTarget({ id: `question-${card.id}` })
  }

  function moveCard(cardId, step) {
    const from = cards.findIndex((card) => card.id === cardId)
    const to = from + step
    if (from < 0 || to < 0 || to >= cards.length) return
    setCards(moveItem(cards, from, to))
    // Keep focus on the arrow that was pressed, or the other one once the
    // card reaches the top or bottom.
    const atEdge = to === 0 || to === cards.length - 1
    const direction = (step < 0) !== atEdge ? 'up' : 'down'
    setFocusTarget({ id: `move-${direction}-${cardId}` })
  }

  // Enter moves to the next field instead of saving the whole set; Enter in
  // the last field adds a card. Ctrl/⌘+Enter saves from anywhere.
  function handleFormKeyDown(event) {
    if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing) {
      return
    }
    const target = event.target
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      formRef.current?.requestSubmit()
      return
    }
    if (
      !(target instanceof HTMLInputElement) ||
      target.type !== 'text' ||
      target.closest('.math-palette')
    ) {
      return
    }
    event.preventDefault()
    const fields = [...formRef.current.querySelectorAll('input[type="text"]')].filter(
      (field) => !field.disabled && !field.closest('.math-palette'),
    )
    const next = fields[fields.indexOf(target) + 1]
    if (next) next.focus()
    else addCard()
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
      setFocusTarget({ id: 'study-set-title' })
      return
    }

    // Started but unfinished cards used to be dropped without a word.
    const unfinished = cards
      .map((card, index) => ({ card, number: index + 1, problem: cardProblem(card) }))
      .filter(({ card, problem }) => problem && !isCardBlank(card))
    if (unfinished.length > 0) {
      setFlaggedIds(unfinished.map(({ card }) => card.id))
      setError(`Finish or remove these cards first. ${describeUnfinished(unfinished)}`)
      setFocusTarget({ id: `question-${unfinished[0].card.id}` })
      return
    }
    setFlaggedIds([])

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

    setBaseline(snapshotOf({ title, subject, tagsText, visibility, cards }))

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

      <GenerateFromFile
        disabled={!session}
        editing={isEditing}
        onGenerated={handleGenerated}
      />

      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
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
          {cards.map((card, index) => {
            const problem = flaggedIds.includes(card.id) ? cardProblem(card) : null
            return (
              <MathToolsProvider key={card.id}>
                <li
                  className={problem ? 'card-row pixel-panel card-row--flagged' : 'card-row pixel-panel'}
                >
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
                    <MathToolsButton
                      className="card-math-btn pixel-btn pixel-btn--ghost"
                      aria-label={`Math symbols for card ${index + 1}`}
                    />
                    <div className="card-move">
                      <button
                        id={`move-up-${card.id}`}
                        type="button"
                        className="move-btn pixel-btn pixel-btn--ghost"
                        onClick={() => moveCard(card.id, -1)}
                        disabled={index === 0}
                        aria-label={`Move card ${index + 1} up`}
                        title="Move up"
                      >
                        ↑
                      </button>
                      <button
                        id={`move-down-${card.id}`}
                        type="button"
                        className="move-btn pixel-btn pixel-btn--ghost"
                        onClick={() => moveCard(card.id, 1)}
                        disabled={index === cards.length - 1}
                        aria-label={`Move card ${index + 1} down`}
                        title="Move down"
                      >
                        ↓
                      </button>
                    </div>
                    <button
                      type="button"
                      className="remove-btn pixel-btn pixel-btn--ghost"
                      onClick={() => removeCard(card.id)}
                      disabled={cards.length <= 1}
                      aria-label={`Remove card ${index + 1}`}
                    >
                      Remove
                    </button>
                  </div>

                  {problem ? (
                    <p className="card-problem" role="alert">
                      This card needs you to {problem}.
                    </p>
                  ) : null}

                  <MathToolsPanel hint="Click in the question or answer first." />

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
                      <MathField
                        id={`question-${card.id}`}
                        defaultTarget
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
                        <MathField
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
                                <MathField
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
              </MathToolsProvider>
            )
          })}
        </ol>

        <div className="actions editor-bar">
          {error ? (
            <p className="form-error editor-bar-error" role="alert">
              {error}
            </p>
          ) : null}
          <p className="editor-bar-status">
            {cards.filter(isCardComplete).length} of {cards.length} cards ready
            {dirty ? ' · Unsaved changes' : ''}
            <span className="editor-bar-hint">
              {' '}· Enter: next field · {SAVE_SHORTCUT}: save
            </span>
          </p>
          <div className="editor-bar-buttons">
            <button type="button" className="pixel-btn pixel-btn--ghost" onClick={addCard}>
              + Add card
            </button>
            <button type="submit" className="pixel-btn pixel-btn--gold">
              {isEditing ? 'Save changes' : 'Create'}
            </button>
          </div>
        </div>
      </form>
    </main>
  )
}

export default CreateStudySetPage
