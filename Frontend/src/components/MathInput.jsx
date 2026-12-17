import { useId, useRef, useState } from 'react'
import { insertAt, SYMBOL_GROUPS } from '../lib/mathSymbols.js'
import './MathInput.css'

// A text input with a button that opens a grid of math symbols.
// onChange receives the new string, not an event.
function MathInput({ value, onChange, disabled = false, readOnly = false, ...inputProps }) {
  const inputRef = useRef(null)
  const paletteId = useId()
  const [open, setOpen] = useState(false)
  const locked = disabled || readOnly

  function insert(symbol) {
    const input = inputRef.current
    const next = insertAt(value ?? '', symbol, input?.selectionStart, input?.selectionEnd)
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
      {open && !locked ? (
        <div id={paletteId} className="math-palette" role="group" aria-label="Math symbols">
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
