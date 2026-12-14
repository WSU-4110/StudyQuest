import { VISIBILITY_OPTIONS } from '../lib/studySets.js'

// Private / Friends / Public choice for a study set.
function VisibilityToggle({ value, onChange, disabled = false }) {
  const selected =
    VISIBILITY_OPTIONS.find((option) => option.value === value) ??
    VISIBILITY_OPTIONS[0]

  return (
    <fieldset className="visibility-toggle" disabled={disabled}>
      <legend>Who can see this set</legend>
      <div className="visibility-options" role="radiogroup">
        {VISIBILITY_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={
              option.value === selected.value
                ? 'visibility-option px-round active'
                : 'visibility-option px-round'
            }
          >
            <input
              type="radio"
              name="study-set-visibility"
              value={option.value}
              checked={option.value === selected.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      <p className="field-hint">{selected.description}</p>
    </fieldset>
  )
}

export default VisibilityToggle
