import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { SIGNED_IN_HOME } from '../components/RouteGuards.jsx'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import {
  HAIR_COLORS,
  HAIRSTYLES,
  PANTS_COLORS,
  SHIRT_COLORS,
  SHOE_COLORS,
  SKIN_COLORS,
  normalizeAvatar,
} from '../lib/avatarSwatches.js'
import { loadAvatar, saveAvatar } from '../services/avatar.js'
import './AvatarPage.css'

function swatches(table, pick) {
  return Object.entries(table).map(([name, value]) => ({ name, color: pick(value) }))
}

const ROWS = [
  { key: 'hairColor', label: 'Hair colour', options: swatches(HAIR_COLORS, (c) => c.base) },
  { key: 'skin', label: 'Skin', options: swatches(SKIN_COLORS, (c) => c.base) },
  { key: 'shirt', label: 'Shirt', options: swatches(SHIRT_COLORS, (c) => c.base) },
  { key: 'pants', label: 'Pants', options: swatches(PANTS_COLORS, (c) => c) },
  { key: 'shoes', label: 'Shoes', options: swatches(SHOE_COLORS, (c) => c) },
]

const pickOne = (list) => list[Math.floor(Math.random() * list.length)]
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export default function AvatarPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const firstTime = useLocation().state?.firstTime === true
  const [look, setLook] = useState(() => normalizeAvatar({}))
  const [status, setStatus] = useState('loading') // loading | ready | saving
  const [message, setMessage] = useState('')
  const loadedFor = useRef(null)

  // Load once per signed-in account, so a token refresh never wipes unsaved edits.
  useEffect(() => {
    if (!session || loadedFor.current === session.user.id) return
    loadedFor.current = session.user.id

    loadAvatar(session)
      .then((stored) => setLook(normalizeAvatar(stored)))
      .catch((error) => setMessage(error.message))
      .finally(() => setStatus('ready'))
  }, [session])

  const styles = HAIRSTYLES[look.body]
  const styleIndex = Math.max(0, styles.indexOf(look.hair))

  function update(patch) {
    setLook((current) => ({ ...current, ...patch }))
    setMessage('')
  }

  function stepHair(direction) {
    const next = (styleIndex + direction + styles.length) % styles.length // wraps at both ends
    update({ hair: styles[next] })
  }

  // Colours stay; the hairstyle moves to the same position in the other body's list.
  function chooseBody(body) {
    if (body === look.body) return
    const list = HAIRSTYLES[body]
    update({ body, hair: list[Math.min(styleIndex, list.length - 1)] })
  }

  // Changes the preview only. Nothing is stored until Save.
  function randomize() {
    update({
      hair: pickOne(styles),
      hairColor: pickOne(Object.keys(HAIR_COLORS)),
      skin: pickOne(Object.keys(SKIN_COLORS)),
      shirt: pickOne(Object.keys(SHIRT_COLORS)),
      pants: pickOne(Object.keys(PANTS_COLORS)),
      shoes: pickOne(Object.keys(SHOE_COLORS)),
    })
  }

  async function handleSave() {
    setStatus('saving')
    setMessage('')
    try {
      await saveAvatar(session, look)
      setMessage('Avatar saved!')
      if (firstTime) navigate(SIGNED_IN_HOME)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setStatus('ready')
    }
  }

  const busy = status !== 'ready'

  return (
    <section className="avatar-page">
      <h1>{firstTime ? 'Welcome! Create your character' : 'Create your character'}</h1>

      <div className="avatar-layout">
        <div className="avatar-panel avatar-preview">
          <div className="avatar-stage">
            <PixelAvatar avatar={look} size={256} />
          </div>
          <p className="avatar-caption">Live preview</p>

          <div className="avatar-body-toggle" role="group" aria-label="Body">
            {['female', 'male'].map((body) => (
              <button
                key={body}
                type="button"
                className="pixel-btn pixel-btn--ghost"
                aria-pressed={look.body === body}
                disabled={busy}
                onClick={() => chooseBody(body)}
              >
                {capitalize(body)}
              </button>
            ))}
          </div>
        </div>

        <div className="avatar-panel avatar-controls">
          <div className="avatar-row">
            <span className="avatar-row-label">Hairstyle</span>
            <div className="avatar-carousel">
              <button
                type="button"
                className="pixel-btn pixel-btn--ghost"
                aria-label="Previous hairstyle"
                data-sound="carousel-prev"
                disabled={busy}
                onClick={() => stepHair(-1)}
              >
                ‹
              </button>
              <span className="avatar-style-name" aria-live="polite">
                {look.hair.replace(/-/g, ' ')} · {styleIndex + 1} / {styles.length}
              </span>
              <button
                type="button"
                className="pixel-btn pixel-btn--ghost"
                aria-label="Next hairstyle"
                data-sound="carousel-next"
                disabled={busy}
                onClick={() => stepHair(1)}
              >
                ›
              </button>
            </div>
          </div>

          {ROWS.map((row) => (
            <div key={row.key} className="avatar-row">
              <span className="avatar-row-label">{row.label}</span>
              <div className="avatar-swatches" role="group" aria-label={row.label}>
                {row.options.map((option) => (
                  <button
                    key={option.name}
                    type="button"
                    className="avatar-swatch"
                    style={{ backgroundColor: option.color }}
                    aria-label={`${row.label}: ${option.name}`}
                    aria-pressed={look[row.key] === option.name}
                    title={capitalize(option.name)}
                    disabled={busy}
                    onClick={() => update({ [row.key]: option.name })}
                  />
                ))}
              </div>
            </div>
          ))}

          <div className="avatar-actions">
            {firstTime && (
              <Link className="pixel-btn pixel-btn--ghost" to={SIGNED_IN_HOME}>
                Skip for now
              </Link>
            )}
            <button type="button" className="pixel-btn pixel-btn--ghost" disabled={busy} onClick={randomize}>
              Randomize
            </button>
            <button type="button" className="pixel-btn pixel-btn--gold" disabled={busy} onClick={handleSave}>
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