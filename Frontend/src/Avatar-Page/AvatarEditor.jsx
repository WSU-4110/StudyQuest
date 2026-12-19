import PixelAvatar from '../components/PixelAvatar.jsx'
import ProfilePicture from '../components/ProfilePicture.jsx'
import {
  BACKGROUND_PRESETS,
  BODIES,
  COLOR_ROWS,
  avatarBackground,
  colorOption,
  HAIR_STYLES,
  cycleHair,
  isHexColor,
  hairLabel,
  randomAvatar,
  switchBody,
} from '../lib/avatarOptions.js'
import { HIDDEN } from '../lib/useMyAvatar.js'
import './AvatarPage.css'

function AnyColour({ label, value, active, disabled, onChange }) {
  return (
    <label
      className="avatar-any"
      data-active={active || undefined}
      style={active ? { background: value } : undefined}
      title="Any colour"
    >
      <input
        type="color"
        aria-label={`${label}: Any colour`}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

function Swatches({ palette, busy, onPick }) {
  return (
    <div className="avatar-swatches" role="group" aria-label={palette.label}>
      {palette.options.map((option) => (
        <button
          key={option.id}
          type="button"
          className="avatar-swatch"
          style={{ backgroundColor: option.color }}
          aria-label={`${palette.label}: ${option.label}`}
          aria-pressed={palette.value === option.id}
          title={option.label}
          disabled={busy}
          onClick={() => onPick(palette.key, option.id)}
        />
      ))}
      <AnyColour
        label={palette.label}
        value={palette.color}
        active={palette.custom}
        disabled={busy}
        onChange={(value) => onPick(palette.key, value)}
      />
    </div>
  )
}

function getPalettes(look) {
  const background = avatarBackground(look)
  return [
    ...COLOR_ROWS.map((row) => ({
      key: row.key,
      label: row.label,
      options: row.options.map((option) => ({ id: option.id, label: option.label, color: row.swatch(option) })),
      value: look[row.key],
      color: colorOption(row.key, look[row.key]).base,
      custom: isHexColor(look[row.key]),
    })),
    {
      key: 'background',
      label: 'Background',
      options: BACKGROUND_PRESETS.map((preset) => ({ id: preset.id, label: preset.label, color: preset.id })),
      value: background,
      color: background,
      custom: !BACKGROUND_PRESETS.some((preset) => preset.id === background),
    },
  ]
}

export default function AvatarEditor({ editor, leading = null, trailing = null, compact = false }) {
  const { look, update, busy } = editor
  const styles = HAIR_STYLES[look.body]
  const styleIndex = Math.max(0, styles.indexOf(look.hair))
  const palettes = getPalettes(look)
  const background = palettes.at(-1)
  const pick = (key, value) => update({ ...look, [key]: value })

  return (
    <div className={compact ? 'avatar-layout avatar-layout--compact' : 'avatar-layout'}>
      <div className="avatar-panel pixel-panel avatar-preview">
        <div className="avatar-stage" style={compact ? { background: background.color } : undefined}>
          <PixelAvatar avatar={look} size={compact ? 160 : 256} style={editor.shown ? undefined : HIDDEN} />
        </div>
        <p className="avatar-caption">Live preview</p>

        <div className="avatar-body-toggle" role="group" aria-label="Body">
          {BODIES.map((body) => (
            <button
              key={body.id}
              type="button"
              className="pixel-btn pixel-btn--ghost"
              aria-pressed={look.body === body.id}
              disabled={busy}
              onClick={() => update(switchBody(look, body.id))}
            >
              {body.label}
            </button>
          ))}
        </div>
      </div>

      <div className="avatar-panel pixel-panel avatar-controls">
        <div className="avatar-row">
          <span className="avatar-row-label">Hairstyle</span>
          <div className="avatar-carousel">
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost"
              aria-label="Previous hairstyle"
              disabled={busy}
              onClick={() => update(cycleHair(look, -1))}
            >
              ‹
            </button>
            <span className="avatar-style-name" aria-live="polite">
              {hairLabel(look.hair)} · {styleIndex + 1} / {styles.length}
            </span>
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost"
              aria-label="Next hairstyle"
              disabled={busy}
              onClick={() => update(cycleHair(look, 1))}
            >
              ›
            </button>
          </div>
        </div>

        {compact ? (
          <div className="avatar-palettes">
            {palettes.map((palette) => (
              <div key={palette.key} className="avatar-palette">
                <span className="avatar-row-label">{palette.label}</span>
                <Swatches palette={palette} busy={busy} onPick={pick} />
              </div>
            ))}
          </div>
        ) : (
          <>
            {palettes.slice(0, -1).map((palette) => (
              <div key={palette.key} className="avatar-row">
                <span className="avatar-row-label">{palette.label}</span>
                <Swatches palette={palette} busy={busy} onPick={pick} />
              </div>
            ))}

            <div className="avatar-row avatar-pfp-row">
              <span className="avatar-row-label">Profile picture</span>
              <div className="avatar-pfp">
                <ProfilePicture avatar={look} size={96} />
                <div className="avatar-pfp-controls">
                  <Swatches palette={background} busy={busy} onPick={pick} />
                </div>
              </div>
            </div>
          </>
        )}

        <div className="avatar-actions">
          {leading}
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost"
            disabled={busy}
            onClick={() => update(randomAvatar(look))}
          >
            Randomize
          </button>
          {trailing}
        </div>

        <p className="avatar-message" role="status">
          {editor.message}
        </p>
      </div>
    </div>
  )
}
