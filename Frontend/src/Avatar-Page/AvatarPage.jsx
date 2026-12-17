import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import ProfilePicture from '../components/ProfilePicture.jsx'
import { SIGNED_IN_HOME } from '../components/RouteGuards.jsx'
import { readAvatarCache, writeAvatarCache } from '../lib/avatarCache.js'
import {
  BACKGROUND_PRESETS,
  BODIES,
  COLOR_ROWS,
  avatarBackground,
  HAIR_STYLES,
  cycleHair,
  hairLabel,
  normalizeAvatar,
  randomAvatar,
  switchBody,
} from '../lib/avatarOptions.js'
import { HIDDEN } from '../lib/useMyAvatar.js'
import { ensureUserProfile } from '../lib/userProfile.js'
import { loadMyAvatar, saveMyAvatar } from '../services/avatar.js'
import './AvatarPage.css'

// Keeps the cached avatar other pages draw from up to date. Only an existing
// entry is updated, since a new one wouldn't know the equipped items.
function updateCachedAvatar(authId, avatar) {
  const cached = readAvatarCache(authId)
  if (cached) writeAvatarCache({ ...cached, avatar })
}

export default function AvatarPage() {
  const { session } = useAuth()
  const authId = session?.user?.id ?? null
  const navigate = useNavigate()
  const firstTime = useLocation().state?.firstTime === true

  // The cached look draws straight away. With none, the preview stays hidden
  // until the saved look loads, so the default avatar never flashes.
  const [cached] = useState(() => readAvatarCache(authId))
  const [look, setLook] = useState(() => normalizeAvatar(cached?.avatar))
  const [status, setStatus] = useState('loading') // loading | ready | saving
  const [message, setMessage] = useState('')
  const loadedFor = useRef(null)

  // Load once per signed-in account, so a token refresh never wipes unsaved edits.
  useEffect(() => {
    if (!authId || loadedFor.current === authId) return
    loadedFor.current = authId

    async function load() {
      let stored = await loadMyAvatar(authId)
      if (stored === null) {
        await ensureUserProfile(session) // a brand-new player has no users row yet
        stored = await loadMyAvatar(authId)
      }
      return stored ?? {}
    }

    load()
      .then((stored) => {
        setLook(normalizeAvatar(stored))
        updateCachedAvatar(authId, stored)
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setStatus('ready'))
  }, [authId, session])

  const styles = HAIR_STYLES[look.body]
  const styleIndex = Math.max(0, styles.indexOf(look.hair))
  const busy = status !== 'ready'
  const background = avatarBackground(look)

  function update(next) {
    setLook(normalizeAvatar(next))
    setMessage('')
  }

  async function handleSave() {
    setStatus('saving')
    setMessage('')
    try {
      updateCachedAvatar(authId, await saveMyAvatar(authId, look))
      if (firstTime) navigate(SIGNED_IN_HOME)
      else setMessage('Avatar saved!')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setStatus('ready')
    }
  }

  return (
    <section className="avatar-page">
      <h1>{firstTime ? 'Welcome! Create your character' : 'Create your character'}</h1>

      <div className="avatar-layout">
        <div className="avatar-panel pixel-panel avatar-preview">
          <div className="avatar-stage">
            <PixelAvatar
              avatar={look}
              size={256}
              style={cached || status !== 'loading' ? undefined : HIDDEN}
            />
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

          {COLOR_ROWS.map((row) => (
            <div key={row.key} className="avatar-row">
              <span className="avatar-row-label">{row.label}</span>
              <div className="avatar-swatches" role="group" aria-label={row.label}>
                {row.options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="avatar-swatch"
                    style={{ backgroundColor: row.swatch(option) }}
                    aria-label={`${row.label}: ${option.label}`}
                    aria-pressed={look[row.key] === option.id}
                    title={option.label}
                    disabled={busy}
                    onClick={() => update({ ...look, [row.key]: option.id })}
                  />
                ))}
              </div>
            </div>
          ))}

          <div className="avatar-row avatar-pfp-row">
            <span className="avatar-row-label" id="avatar-pfp-label">
              Profile picture
            </span>
            <div className="avatar-pfp">
              <ProfilePicture avatar={look} size={96} />
              <div className="avatar-pfp-controls">
                <div
                  className="avatar-swatches"
                  role="group"
                  aria-labelledby="avatar-pfp-label"
                >
                  {BACKGROUND_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="avatar-swatch"
                      style={{ backgroundColor: preset.id }}
                      aria-label={`Background: ${preset.label}`}
                      aria-pressed={background === preset.id}
                      title={preset.label}
                      disabled={busy}
                      onClick={() => update({ ...look, background: preset.id })}
                    />
                  ))}
                </div>
                <label className="avatar-color-picker">
                  <input
                    type="color"
                    value={background}
                    disabled={busy}
                    onChange={(event) => update({ ...look, background: event.target.value })}
                  />
                  <span>Any colour</span>
                  <code>{background}</code>
                </label>
              </div>
            </div>
          </div>

          <div className="avatar-actions">
            {firstTime && (
              <Link className="pixel-btn pixel-btn--ghost" to={SIGNED_IN_HOME}>
                Skip for now
              </Link>
            )}
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost"
              disabled={busy}
              onClick={() => update(randomAvatar(look))}
            >
              Randomize
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn--gold"
              disabled={busy}
              onClick={handleSave}
            >
              {status === 'saving' ? 'Saving…' : 'Save'}
            </button>
          </div>

          <p className="avatar-message" role="status">
            {message}
          </p>
        </div>
      </div>
    </section>
  )
}