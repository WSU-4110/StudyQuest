import { useEffect, useId, useRef } from 'react'
import './AuthPixel.css'

const MOTES = [
  { x: 8, delay: 0 },
  { x: 19, delay: 2.6 },
  { x: 31, delay: 5.1 },
  { x: 44, delay: 1.3 },
  { x: 57, delay: 3.9 },
  { x: 69, delay: 6.2 },
  { x: 81, delay: 0.7 },
  { x: 92, delay: 4.4 },
]

function Torch() {
  return (
    <span className="auth-torch">
      <span className="auth-sprite-art auth-torch-glow" />
      <span className="auth-sprite-art auth-torch-sconce" />
      <span className="auth-sprite-art auth-torch-flame" />
    </span>
  )
}

function DungeonRoom() {
  return (
    <div className="auth-room" aria-hidden="true">
      <span className="auth-web auth-web--left" />
      <span className="auth-web auth-web--right" />
      <span className="auth-banner auth-banner--left" />
      <span className="auth-banner auth-banner--right" />
      <span className="auth-pillar auth-pillar--left">
        <Torch />
      </span>
      <span className="auth-pillar auth-pillar--right">
        <Torch />
      </span>
      <span className="auth-floor" />
      <span className="auth-prop auth-prop--chest" />
      <span className="auth-prop auth-prop--books" />
      <span className="auth-prop auth-prop--skull" />
      <span className="auth-prop auth-prop--potion" />
      {MOTES.map((mote) => (
        <span
          key={mote.x}
          className="auth-mote"
          style={{ '--x': mote.x, '--delay': `${mote.delay}s` }}
        />
      ))}
    </div>
  )
}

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
      <DungeonRoom />
      <section className="auth-card" aria-labelledby={headingId}>
        <h1
          id={headingId}
          className="auth-title pixel-heading"
          ref={headingRef}
          tabIndex={-1}
        >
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
