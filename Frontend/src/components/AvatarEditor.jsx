import PixelAvatar from './PixelAvatar.jsx'
import {
  BODIES,
  COLOR_ROWS,
  HAIR_STYLES,
  cycleHair,
  hairLabel,
  normalizeAvatar,
  randomAvatar,
  switchBody,
} from '../lib/avatarOptions.js'
import './AvatarEditor.css'

// Body, hairstyle arrows and colour swatches with a live preview.
// Controlled: value is an avatar, onChange gets the next one. Nothing is saved here.
export default function AvatarEditor({ value, onChange, disabled = false }) {
  const avatar = normalizeAvatar(value)
  const styles = HAIR_STYLES[avatar.body]
  const hairIndex = styles.indexOf(avatar.hair)

  return (
    <div className="avatar-editor">
      <div className="avatar-editor-preview px-round px-round--drop">
        <PixelAvatar avatar={avatar} size={192} />
      </div>

      <div className="avatar-editor-controls">
        <fieldset className="avatar-editor-group">
          <legend>Body</legend>
          <div className="avatar-editor-toggle">
            {BODIES.map((body) => (
              <button
                key={body.id}
                type="button"
                className="avatar-editor-choice px-round px-round--raise"
                aria-pressed={avatar.body === body.id}
                disabled={disabled}
                onClick={() => onChange(switchBody(avatar, body.id))}
              >
                {body.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="avatar-editor-group">
          <legend>Hairstyle</legend>
          <div className="avatar-editor-carousel">
            <button
              type="button"
              className="avatar-editor-arrow px-round px-round--raise"
              aria-label="Previous hairstyle"
              data-sound="carousel-prev"
              disabled={disabled}
              onClick={() => onChange(cycleHair(avatar, -1))}
            >
              ‹
            </button>
            <p className="avatar-editor-hair" aria-live="polite">
              <span>{hairLabel(avatar.hair)}</span>
              <small>
                {hairIndex + 1} of {styles.length}
              </small>
            </p>
            <button
              type="button"
              className="avatar-editor-arrow px-round px-round--raise"
              aria-label="Next hairstyle"
              data-sound="carousel-next"
              disabled={disabled}
              onClick={() => onChange(cycleHair(avatar, 1))}
            >
              ›
            </button>
          </div>
        </fieldset>

        {COLOR_ROWS.map((row) => (
          <fieldset key={row.key} className="avatar-editor-group">
            <legend>{row.label}</legend>
            <div className="avatar-editor-swatches">
              {row.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="avatar-swatch px-round"
                  style={{ '--swatch': row.swatch(option) }}
                  aria-label={option.label}
                  aria-pressed={avatar[row.key] === option.id}
                  title={option.label}
                  disabled={disabled}
                  onClick={() => onChange({ ...avatar, [row.key]: option.id })}
                />
              ))}
            </div>
          </fieldset>
        ))}

        <button
          type="button"
          className="pixel-btn pixel-btn--ghost avatar-editor-random"
          disabled={disabled}
          onClick={() => onChange(randomAvatar(avatar))}
        >
          Randomize
        </button>
      </div>
    </div>
  )
}
