import { Link } from 'react-router-dom'
import { PROFILE_FRAMES, frameClass } from '../lib/profileFrames.js'

function Choice({ frame, status }) {
  return (
    <>
      <span className={`frame-swatch ${frameClass(frame)}`} aria-hidden="true" />
      <span className="frame-choice-text">
        <span>{frame.name}</span>
        <span className="frame-choice-status">{status}</span>
      </span>
    </>
  )
}

export default function FramePicker({ current, ownedIds, busy, onChoose }) {
  return (
    <section className="frame-picker" aria-labelledby="frame-picker-heading">
      <h3 id="frame-picker-heading">Profile frame</h3>
      <ul className="frame-picker-options">
        {PROFILE_FRAMES.map((frame) => {
          const isCurrent = frame.key === current.key
          const canUse = frame.free || ownedIds.has(frame.itemId)
          return (
            <li key={frame.key}>
              {canUse ? (
                <button
                  type="button"
                  className="frame-choice px-round"
                  aria-pressed={isCurrent}
                  disabled={busy}
                  onClick={() => !isCurrent && onChoose(frame)}
                >
                  <Choice frame={frame} status={isCurrent ? 'In use' : 'Owned'} />
                </button>
              ) : (
                <Link className="frame-choice px-round" to="/shop">
                  <Choice frame={frame} status="Buy in shop" />
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
