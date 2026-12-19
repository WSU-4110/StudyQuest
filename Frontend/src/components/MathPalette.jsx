import { useId, useImperativeHandle, useRef, useState } from 'react'
import { SYMBOL_GROUPS, insertAt, symbolParts } from '../lib/mathSymbols.js'
import { TEMPLATES, cellKey, startingValues } from '../lib/mathTemplates.js'
import { hasMath } from '../lib/mathMarkup.js'
import MathText from './MathText.jsx'
import './MathInput.css'

function Builder({ kind, onInsert, onCancel, ref }) {
  const template = TEMPLATES[kind]
  const id = useId()
  const [values, setValues] = useState(() => startingValues(template))
  const inputs = useRef({})
  const active = useRef(null)
  const grid = template.grid?.(values)
  const ready = Boolean(template.ready(values))
  const built = ready ? template.build(values) : ''

  function set(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  function insert() {
    if (ready) onInsert(built)
  }

  useImperativeHandle(ref, () => ({
    type(text) {
      const mounted = Object.entries(inputs.current).filter(([, node]) => node)
      const [key, input] = mounted.find(([name]) => name === active.current) ?? mounted[0] ?? []
      if (!input) return
      const next = insertAt(input.value, text, input.selectionStart, input.selectionEnd)
      set(key, next.value)
      requestAnimationFrame(() => {
        input.focus()
        input.setSelectionRange(next.caret, next.caret)
      })
    },
  }))

  function textBox(key, props) {
    return (
      <input
        key={key}
        {...props}
        ref={(node) => {
          inputs.current[key] = node
        }}
        type="text"
        value={values[key] ?? ''}
        autoComplete="off"
        onFocus={() => {
          active.current = key
        }}
        onChange={(event) => set(key, event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            insert()
          }
          if (event.key === 'Escape') onCancel()
        }}
      />
    )
  }

  return (
    <div className="math-builder" role="group" aria-label={template.title}>
      {template.fields.map((field, index) => (
        <label key={field.key} className="math-builder-field" htmlFor={`${id}-${field.key}`}>
          <span>{field.label}</span>
          {field.options ? (
            <select
              id={`${id}-${field.key}`}
              value={values[field.key]}
              autoFocus={index === 0}
              onChange={(event) => set(field.key, event.target.value)}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            textBox(field.key, {
              id: `${id}-${field.key}`,
              placeholder: field.placeholder,
              autoFocus: index === 0,
            })
          )}
        </label>
      ))}
      {grid ? (
        <div className="math-builder-grid" style={{ '--math-cols': grid.cols }}>
          {Array.from({ length: grid.rows * grid.cols }, (_, cell) => {
            const row = Math.floor(cell / grid.cols)
            const col = cell % grid.cols
            return textBox(cellKey(row, col), {
              'aria-label': grid.label(row, col),
              placeholder: grid.hint?.(row, col),
            })
          })}
        </div>
      ) : null}
      {ready ? (
        <p className="math-builder-preview">
          <MathText text={built} />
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

function MathPalette({ id, onInsert, disabled = false, note = null }) {
  const [label, setLabel] = useState(SYMBOL_GROUPS[0].label)
  const [open, setOpen] = useState(null)
  const builder = useRef(null)
  const group = SYMBOL_GROUPS.find((option) => option.label === label)
  const building = Boolean(open) && !disabled

  return (
    <div id={id} className="math-palette" role="group" aria-label="Math symbols">
      {note ? <p className="math-palette-note">{note}</p> : null}
      <div className="math-palette-tabs">
        {SYMBOL_GROUPS.map((option) => (
          <button
            key={option.label}
            type="button"
            className="math-tab"
            aria-pressed={label === option.label}
            onMouseDown={keepFocus}
            onClick={() => setLabel(option.label)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {group.templates ? (
        <div className="math-palette-templates">
          {group.templates.map((kind) => (
            <button
              key={kind}
              type="button"
              className="math-template"
              aria-pressed={open === kind}
              disabled={disabled}
              onClick={() => setOpen((prev) => (prev === kind ? null : kind))}
            >
              <span className="math-template-icon" aria-hidden="true">
                {TEMPLATES[kind].icon}
              </span>
              {TEMPLATES[kind].title}
            </button>
          ))}
        </div>
      ) : null}
      {building ? (
        <Builder
          key={open}
          ref={builder}
          kind={open}
          onInsert={(text) => {
            onInsert(text)
            setOpen(null)
          }}
          onCancel={() => setOpen(null)}
        />
      ) : null}
      <div className="math-palette-symbols">
        {group.symbols.map(symbolParts).map(({ show, text, tex }) => (
          <button
            key={show}
            type="button"
            className="math-symbol"
            disabled={disabled}
            onMouseDown={keepFocus}
            onClick={() => (building ? builder.current?.type(tex) : onInsert(text, tex))}
          >
            {show}
          </button>
        ))}
      </div>
    </div>
  )
}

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
