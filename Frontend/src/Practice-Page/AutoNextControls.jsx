export function AutoNextBar({ delay }) {
  return (
    <div className="auto-next-bar" aria-hidden="true">
      <span style={{ animationDuration: `${delay}ms` }} />
    </div>
  )
}

export function AutoNextToggle({ on, onToggle }) {
  return (
    <button
      type="button"
      className="pixel-btn pixel-btn--ghost practice-small-btn"
      aria-pressed={on}
      title="Move to the next question by itself after each answer"
      onClick={onToggle}
    >
      Auto-next
    </button>
  )
}
