import { useId, useRef, useState } from 'react'
import { insertAt, SYMBOL_GROUPS } from '../lib/mathSymbols.js'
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

// A text input with a button that opens math symbols plus fraction and
// summation builders. onChange receives the new string, not an event.
function MathInput({ value, onChange, disabled = false, readOnly = false, ...inputProps }) {
  const inputRef = useRef(null)
  const paletteId = useId()
  const [open, setOpen] = useState(false)
  const [builder, setBuilder] = useState(null)
  const locked = disabled || readOnly

  function insert(text) {
    const input = inputRef.current
    const next = insertAt(value ?? '', text, input?.selectionStart, input?.selectionEnd)
    onChange(next.value)
    requestAnimationFrame(() => {
      input?.focus()
      input?.setSelectionRange(next.caret, next.caret)
    })
  }

  return (
    <div className="math-input">
      <div className="math-input-row">
        <input
          {...inputProps}
          ref={inputRef}
          type="text"
          value={value ?? ''}
          disabled={disabled}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="math-toggle"
          aria-expanded={open && !locked}
          aria-controls={paletteId}
          aria-label="Math symbols"
          title="Math symbols"
          disabled={locked}
          onClick={() => {
            setOpen((prev) => !prev)
            setBuilder(null)
          }}
        >
          √x
        </button>
      </div>
      {hasMath(value) ? (
        <p className="math-preview">
          <span className="math-preview-label">Shows as: </span>
          <MathText text={value} />
        </p>
      ) : null}
      {open && !locked ? (
        <div id={paletteId} className="math-palette" role="group" aria-label="Math symbols">
          <div className="math-palette-group">
            <span className="math-palette-label">Build</span>
            {Object.entries(BUILDERS).map(([kind, { title }]) => (
              <button
                key={kind}
                type="button"
                className="math-symbol math-symbol--wide"
                aria-pressed={builder === kind}
                onClick={() => setBuilder((prev) => (prev === kind ? null : kind))}
              >
                {kind === 'fraction' ? 'a⁄b ' : '∑ '}
                {title}
              </button>
            ))}
          </div>
          {builder ? (
            <Builder
              key={builder}
              kind={builder}
              onInsert={(text) => {
                insert(text)
                setBuilder(null)
              }}
              onCancel={() => setBuilder(null)}
            />
          ) : null}
          {SYMBOL_GROUPS.map((group) => (
            <div key={group.label} className="math-palette-group">
              <span className="math-palette-label">{group.label}</span>
              {group.symbols.map((symbol) => (
                <button
                  key={symbol}
                  type="button"
                  className="math-symbol"
                  // Keeps the cursor in the text box while clicking.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insert(symbol)}
                >
                  {symbol}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default MathInput
