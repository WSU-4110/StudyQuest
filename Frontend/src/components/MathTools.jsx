import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { insertMathAt } from '../lib/mathSymbols.js'
import MathPalette, { MathPreview } from './MathPalette.jsx'
import './MathInput.css'

// One math button shared by a group of text boxes, such as the question and
// answer of a card. Symbols go in at the cursor of the box clicked last, or
// the default box until one is clicked.
const MathToolsContext = createContext(null)

export function MathToolsProvider({ children }) {
  const panelId = useId()
  const [clicked, setTarget] = useState(null)
  const [fallback, setFallback] = useState(null)
  const [open, setOpen] = useState(false)
  const target = clicked ?? fallback
  const tools = useMemo(
    () => ({ panelId, target, setTarget, setFallback, open, setOpen }),
    [panelId, target, open],
  )
  return <MathToolsContext.Provider value={tools}>{children}</MathToolsContext.Provider>
}

// A text box the shared math button can type into. defaultTarget makes it
// the one symbols go into before any box is clicked. onChange receives the
// new string, not an event.
export function MathField({
  value,
  onChange,
  className = '',
  onFocus,
  defaultTarget = false,
  ...inputProps
}) {
  const tools = useContext(MathToolsContext)
  const setTarget = tools?.setTarget
  const setFallback = tools?.setFallback
  const inputRef = useRef(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  })

  // Kept as one object for the field's lifetime, so it can be compared with
  // the current target.
  const [field] = useState(() => ({
    insert(text, tex) {
      const input = inputRef.current
      if (!input || input.disabled || input.readOnly) return
      const next = insertMathAt(input.value, text, input.selectionStart, input.selectionEnd, tex)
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

  useEffect(() => {
    if (!defaultTarget || !setFallback) return undefined
    setFallback(field)
    return () => setFallback((current) => (current === field ? null : current))
  }, [defaultTarget, setFallback, field])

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

export function MathToolsButton({ className = '', ...buttonProps }) {
  const { panelId, open, setOpen } = useContext(MathToolsContext)
  return (
    <button
      {...buttonProps}
      type="button"
      className={className}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      title="Math symbols and templates"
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
      note={target ? null : hint}
      onInsert={(text, tex) => target?.insert(text, tex)}
    />
  )
}
