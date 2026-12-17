import { useState } from 'react'
import MathInput from '../components/MathInput.jsx'
import MathText from '../components/MathText.jsx'
import QuestionImage from '../components/QuestionImage.jsx'
import { formatCorrectAnswer } from './gameEngine.js'

function optionClass(index, { picked, correctIndexes, feedback, selected }) {
  const classes = ['answer-option', 'px-round', 'px-round--raise']
  if (!feedback) {
    if (selected?.includes(index)) classes.push('selected')
    return classes.join(' ')
  }
  if (correctIndexes.includes(index)) classes.push('correct')
  else if (picked.includes(index)) classes.push('wrong')
  return classes.join(' ')
}

function MultipleChoice({ question, feedback, onSubmit, eliminated }) {
  const [selected, setSelected] = useState([])
  const multiSelect = question.correctIndexes.length > 1

  function handleClick(index) {
    if (!multiSelect) {
      onSubmit([index])
      return
    }
    setSelected((prev) =>
      prev.includes(index)
        ? prev.filter((value) => value !== index)
        : [...prev, index],
    )
  }

  return (
    <>
      {multiSelect ? (
        <p className="answer-hint">Select all that apply</p>
      ) : null}
      <div className="answer-options">
        {question.options.map((option, index) => {
          const knockedOut = eliminated.includes(index)
          let className = optionClass(index, {
            picked: feedback?.response ?? [],
            correctIndexes: question.correctIndexes,
            feedback,
            selected,
          })
          if (knockedOut) className += ' eliminated'
          return (
            <button
              key={`${option}-${index}`}
              type="button"
              className={className}
              // Ticking boxes clicks; a one-tap answer is heard as right or wrong.
              disabled={Boolean(feedback) || knockedOut}
              onClick={() => handleClick(index)}
            >
              <MathText text={option} />
            </button>
          )
        })}
      </div>
      {multiSelect ? (
        <button
          type="button"
          className="answer-submit pixel-btn pixel-btn--gold"
          disabled={Boolean(feedback) || selected.length === 0}
          onClick={() => onSubmit(selected)}
        >
          Submit
        </button>
      ) : null}
    </>
  )
}

function TrueFalse({ question, feedback, onSubmit }) {
  const choices = [
    { label: 'True', value: true },
    { label: 'False', value: false },
  ]

  return (
    <div className="answer-options two-up">
      {choices.map((choice) => {
        const classes = ['answer-option', 'px-round', 'px-round--raise']
        if (feedback) {
          if (choice.value === question.answer) classes.push('correct')
          else if (choice.value === feedback.response) classes.push('wrong')
        }
        return (
          <button
            key={choice.label}
            type="button"
            className={classes.join(' ')}
            disabled={Boolean(feedback)}
            onClick={() => onSubmit(choice.value)}
          >
            {choice.label}
          </button>
        )
      })}
    </div>
  )
}

function ShortAnswer({ feedback, onSubmit, hint }) {
  const [value, setValue] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    if (value.trim()) onSubmit(value)
  }

  let inputClass = 'answer-input px-round'
  if (feedback) inputClass += feedback.correct ? ' correct' : ' wrong'

  return (
    <>
    {hint ? <p className="answer-hint item-hint">Hint: {hint}</p> : null}
    <form className="short-answer-form" onSubmit={handleSubmit}>
      <MathInput
        className={inputClass}
        value={value}
        onChange={setValue}
        readOnly={Boolean(feedback)}
        placeholder="Type your answer"
        aria-label="Your answer"
        autoComplete="off"
        autoFocus
      />
      <button
        type="submit"
        className="answer-submit pixel-btn pixel-btn--gold"
        disabled={Boolean(feedback) || !value.trim()}
      >
        Submit
      </button>
    </form>
    </>
  )
}

// eliminated and hint come from Survival's 50/50 and Hint items.
function QuestionCard({
  question,
  feedback,
  onSubmit,
  eliminated = [],
  hint = null,
}) {
  let cardClass = 'question-card pixel-panel'
  if (feedback) cardClass += feedback.correct ? ' is-correct' : ' is-wrong'

  return (
    <div className={cardClass}>
      <QuestionImage path={question.imagePath} className="question-card-image" />
      <h2 className="question-prompt">
        <MathText text={question.prompt} />
      </h2>

      {question.type === 'multiple_choice' ? (
        <MultipleChoice
          question={question}
          feedback={feedback}
          onSubmit={onSubmit}
          eliminated={eliminated}
        />
      ) : null}
      {question.type === 'true_false' ? (
        <TrueFalse
          question={question}
          feedback={feedback}
          onSubmit={onSubmit}
        />
      ) : null}
      {question.type === 'short_answer' ? (
        <ShortAnswer feedback={feedback} onSubmit={onSubmit} hint={hint} />
      ) : null}

      {feedback && !feedback.correct && question.type === 'short_answer' ? (
        <p className="feedback-answer">
          Answer:{' '}
          <strong>
            <MathText text={formatCorrectAnswer(question)} />
          </strong>
        </p>
      ) : null}
    </div>
  )
}

export default QuestionCard
