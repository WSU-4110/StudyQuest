import { useId, useRef, useState } from 'react'
import { insertMathAt } from '../lib/mathSymbols.js'
import MathPalette, { MathPreview } from './MathPalette.jsx'
import './MathInput.css'

// A single text box with its own math button, for screens with only one
// answer box. Pages with many boxes use MathTools instead, which shares one
// button between them. onChange receives the new string, not an event.
function MathInput({ value, onChange, disabled = false, readOnly = false, ...inputProps }) {
  const inputRef = useRef(null)
  const paletteId = useId()
  const [open, setOpen] = useState(false)
  const locked = disabled || readOnly

  function insert(text, tex) {
    const input = inputRef.current
    const next = insertMathAt(value ?? '', text, input?.selectionStart, input?.selectionEnd, tex)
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
          onClick={() => setOpen((prev) => !prev)}
        >
          √x
        </button>
      </div>
      <MathPreview text={value} />
      {open && !locked ? <MathPalette id={paletteId} onInsert={insert} /> : null}
    </div>
  )
}

export default MathInput
