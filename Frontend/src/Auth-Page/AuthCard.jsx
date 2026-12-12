import { useEffect, useId, useRef } from 'react'
import scholarSprite from '../assets/game-modes/hero-scholar.svg'
import './AuthPixel.css'

// The framed card every auth status page is drawn in.
export function AuthCard({ title, children }) {
  const headingRef = useRef(null)
  const headingId = useId()

  // A new card replaces the one before it, so point screen readers at it.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <div className="auth-pixel">
      <section className="auth-card pixel-panel" aria-labelledby={headingId}>
        <img
          className="auth-sprite pixel-art"
          src={scholarSprite}
          alt=""
          width={80}
          height={80}
        />
        <h1 id={headingId} className="pixel-heading" ref={headingRef} tabIndex={-1}>
          {title}
        </h1>
        {children}
      </section>
    </div>
  )
}

// kind is "error" or "ok".
export function Notice({ kind, children }) {
  return (
    <div
      className={`auth-notice auth-notice--${kind} px-round`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}
