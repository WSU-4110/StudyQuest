import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { insertAt } from '../lib/mathSymbols.js'
import MathPalette, { MathPreview } from './MathPalette.jsx'
import './MathInput.css'

// One math button for a page with many text boxes. Whichever MathField was
// clicked last is the target, and symbols go in at its cursor.
const MathToolsContext = createContext(null)

export function MathToolsProvider({ children }) {
  const panelId = useId()
  const [target, setTarget] = useState(null)
  const [open, setOpen] = useState(false)
  const tools = useMemo(
    () => ({ panelId, target, setTarget, open, setOpen }),
    [panelId, target, open],
  )
  return <MathToolsContext.Provider value={tools}>{children}</MathToolsContext.Provider>
}

// A text box the shared math button can type into. onChange receives the
// new string, not an event.
export function MathField({ value, onChange, className = '', onFocus, ...inputProps }) {
  const tools = useContext(MathToolsContext)
  const setTarget = tools?.setTarget
  const inputRef = useRef(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  })

  // Kept as one object for the field's lifetime, so it can be compared with
  // the current target.
  const [field] = useState(() => ({
    insert(text) {
      const input = inputRef.current
      if (!input || input.disabled || input.readOnly) return
      const next = insertAt(input.value, text, input.selectionStart, input.selectionEnd)
      onChangeRef.current(next.value)
      requestAnimationFrame(() => {
        input.focus()
        input.setSelectionRange(next.caret, next.caret)
      })
    },
  }))

  // A removed box can't stay the target.
  useEffect(
    () => () => setTarget?.((current) => (current === field ? null : current)),
    [setTarget, field],
  )

  const highlighted = Boolean(tools?.open && tools.target === field)

  return (
    <div className="math-input">
      <input
        {...inputProps}
        ref={inputRef}
        type="text"
        className={highlighted ? `${className} math-target` : className}
        value={value ?? ''}
        onFocus={(event) => {
          if (!inputProps.disabled && !inputProps.readOnly) setTarget?.(field)
          onFocus?.(event)
        }}
        onChange={(event) => onChange(event.target.value)}
      />
      <MathPreview text={value} />
    </div>
  )
}

export function MathToolsButton({ className = '' }) {
  const { panelId, open, setOpen } = useContext(MathToolsContext)
  return (
    <button
      type="button"
      className={className}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      title="Math symbols, fractions and summations"
      // Keeps the cursor in the text box.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setOpen((prev) => !prev)}
    >
      <span aria-hidden="true">√x</span> Math
    </button>
  )
}

export function MathToolsPanel({ hint = 'Click in a text box first.' }) {
  const { panelId, target, open } = useContext(MathToolsContext)
  if (!open) return null
  return (
    <MathPalette
      id={panelId}
      disabled={!target}
      note={target ? 'Adds to the highlighted box, at the cursor.' : hint}
      onInsert={(text) => target?.insert(text)}
    />
  )
}
