import { useId, useState } from 'react'
import { SYMBOL_GROUPS } from '../lib/mathSymbols.js'
import { fractionMarkup, hasMath, summationMarkup } from '../lib/mathMarkup.js'
import MathText from './MathText.jsx'
import './MathInput.css'

const BUILDERS = {
  fraction: {
    title: 'Fraction',
    fields: [
      { key: 'top', label: 'Top', placeholder: 'e.g. x + 1' },
      { key: 'bottom', label: 'Bottom', placeholder: 'e.g. 2' },
    ],
    ready: ({ top, bottom }) => top.trim() && bottom.trim(),
    build: ({ top, bottom }) => fractionMarkup(top, bottom),
  },
  summation: {
    title: 'Summation',
    fields: [
      { key: 'to', label: 'Top (upper bound)', placeholder: 'e.g. n' },
      { key: 'from', label: 'Bottom (lower bound)', placeholder: 'e.g. i=1' },
      { key: 'body', label: 'Expression', placeholder: 'e.g. i^2' },
    ],
    ready: ({ body }) => body.trim(),
    build: ({ from, to, body }) => summationMarkup(from, to, body),
  },
}

const emptyValues = (builder) =>
  Object.fromEntries(builder.fields.map((field) => [field.key, '']))

// Fills in the parts of a fraction or summation, then inserts it.
// Not a <form>: these inputs sit inside other forms, and Enter must not
// submit those.
function Builder({ kind, onInsert, onCancel }) {
  const builder = BUILDERS[kind]
  const id = useId()
  const [values, setValues] = useState(() => emptyValues(builder))
  const ready = Boolean(builder.ready(values))

  function insert() {
    if (ready) onInsert(builder.build(values))
  }

  return (
    <div className="math-builder" role="group" aria-label={builder.title}>
      {builder.fields.map((field, index) => (
        <label key={field.key} className="math-builder-field" htmlFor={`${id}-${field.key}`}>
          <span>{field.label}</span>
          <input
            id={`${id}-${field.key}`}
            type="text"
            value={values[field.key]}
            placeholder={field.placeholder}
            autoComplete="off"
            autoFocus={index === 0}
            onChange={(event) =>
              setValues((prev) => ({ ...prev, [field.key]: event.target.value }))
            }
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                insert()
              }
              if (event.key === 'Escape') onCancel()
            }}
          />
        </label>
      ))}
      {ready ? (
        <p className="math-builder-preview">
          <MathText text={builder.build(values)} />
        </p>
      ) : null}
      <div className="math-builder-actions">
        <button type="button" className="math-symbol" disabled={!ready} onClick={insert}>
          Insert
        </button>
        <button type="button" className="math-symbol" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

const keepFocus = (event) => event.preventDefault()

// Symbols plus the fraction and summation builders, one group at a time so
// it stays small. onInsert receives the text to add; where it goes is up to
// the caller.
function MathPalette({ id, onInsert, disabled = false, note = null }) {
  const [group, setGroup] = useState(SYMBOL_GROUPS[0].label)
  const [builder, setBuilder] = useState(null)
  const symbols = SYMBOL_GROUPS.find((option) => option.label === group).symbols

  return (
    <div id={id} className="math-palette" role="group" aria-label="Math symbols">
      {note ? <p className="math-palette-note">{note}</p> : null}
      <div className="math-palette-tabs">
        {SYMBOL_GROUPS.map((option) => (
          <button
            key={option.label}
            type="button"
            className="math-tab"
            aria-pressed={!builder && group === option.label}
            onMouseDown={keepFocus}
            onClick={() => {
              setGroup(option.label)
              setBuilder(null)
            }}
          >
            {option.label}
          </button>
        ))}
        {Object.entries(BUILDERS).map(([kind, { title }]) => (
          <button
            key={kind}
            type="button"
            className="math-tab"
            aria-pressed={builder === kind}
            disabled={disabled}
            onClick={() => setBuilder((prev) => (prev === kind ? null : kind))}
          >
            {kind === 'fraction' ? 'a⁄b ' : '∑ '}
            {title}
          </button>
        ))}
      </div>
      {builder && !disabled ? (
        <Builder
          key={builder}
          kind={builder}
          onInsert={(text) => {
            onInsert(text)
            setBuilder(null)
          }}
          onCancel={() => setBuilder(null)}
        />
      ) : (
        <div className="math-palette-symbols">
          {symbols.map((symbol) => (
            <button
              key={symbol}
              type="button"
              className="math-symbol"
              disabled={disabled}
              // Keeps the cursor in the text box while clicking.
              onMouseDown={keepFocus}
              onClick={() => onInsert(symbol)}
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// "Shows as:" with the formatted math, under a box whose text contains math.
export function MathPreview({ text }) {
  if (!hasMath(text)) return null
  return (
    <p className="math-preview">
      <span className="math-preview-label">Shows as: </span>
      <MathText text={text} />
    </p>
  )
}

export default MathPalette
