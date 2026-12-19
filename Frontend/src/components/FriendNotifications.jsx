import PlayerLink from './PlayerLink.jsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { supabase } from '../lib/supabaseClient.js'

function BellIcon() {
  return (
    <svg
      viewBox="0 0 12 12"
      width="22"
      height="22"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d="M5 0h2v1H5zM4 1h4v1H4zM3 2h6v6H3zM2 8h8v1H2zM1 9h10v1H1zM5 10h2v2H5z" />
    </svg>
  )
}

// The bell in the navbar: incoming friend requests, with Accept and Decline.
function FriendNotifications() {
  const { session } = useAuth()
  const [requests, setRequests] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busyRequestId, setBusyRequestId] = useState(null)
  const [error, setError] = useState('')
  const rootRef = useRef(null)
  const buttonRef = useRef(null)

  const loadIncomingRequests = useCallback(async (showLoading = false) => {
    if (!session) return
    if (showLoading) setLoading(true)

    try {
      const { data, error: requestError } = await supabase.rpc('get_my_friendships')
      if (requestError) throw requestError

      setRequests(
        (data ?? []).filter(
          (item) => item.status === 'pending' && item.direction === 'received',
        ),
      )
      setError('')
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!session) {
      setRequests([])
      return
    }

    loadIncomingRequests(true)
    const intervalId = window.setInterval(() => loadIncomingRequests(), 30000)

    return () => window.clearInterval(intervalId)
  }, [session?.user?.id, loadIncomingRequests])

  // Close on Escape or a click anywhere outside the bell and its panel.
  useEffect(() => {
    if (!open) return

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  async function respondToRequest(request, accept) {
    setBusyRequestId(request.friendship_id)
    setError('')

    try {
      if (accept) {
        const { data, error: updateError } = await supabase
          .from('friendships')
          .update({ status: 'accepted' })
          .eq('friends_id', request.friendship_id)
          .eq('status', 'pending')
          .select('friends_id')
          .maybeSingle()

        if (updateError) throw updateError
        if (!data) throw new Error('That request is no longer available.')
      } else {
        const { data, error: deleteError } = await supabase
          .from('friendships')
          .delete()
          .eq('friends_id', request.friendship_id)
          .select('friends_id')
          .maybeSingle()

        if (deleteError) throw deleteError
        if (!data) throw new Error('That request is no longer available.')
      }

      await loadIncomingRequests()
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      setBusyRequestId(null)
    }
  }

  if (!session) return null

  return (
    <div className="nav-notifications" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="pixel-btn pixel-btn--ghost pixel-btn--icon nav-notifications-button"
        aria-expanded={open}
        aria-controls="nav-notifications-panel"
        aria-label={
          requests.length
            ? `Notifications, ${requests.length} pending friend requests`
            : 'Notifications'
        }
        title="Notifications"
        onClick={() => {
          const nextOpen = !open
          setOpen(nextOpen)
          if (nextOpen) loadIncomingRequests(true)
        }}
      >
        <BellIcon />
      </button>

      {/* Outside the button, whose clipped corners would cut it off. */}
      {requests.length > 0 && (
        <span className="nav-notification-count" aria-hidden="true">
          {requests.length > 9 ? '9+' : requests.length}
        </span>
      )}

      {open && (
        <section
          id="nav-notifications-panel"
          className="nav-notifications-panel px-round px-round--drop"
          aria-label="Notifications"
        >
          <div className="nav-notifications-heading">
            <h2>Friend requests</h2>
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost nav-notifications-small-btn"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>

          {error && (
            <p className="nav-notifications-error" role="alert">
              {error}
            </p>
          )}
          {loading && (
            <p className="nav-notifications-note" role="status">
              Loading notifications...
            </p>
          )}
          {!loading && !error && requests.length === 0 && (
            <p className="nav-notifications-note">No new friend requests.</p>
          )}

          {!loading && requests.length > 0 && (
            <ul className="nav-notifications-list">
              {requests.map((request) => (
                <li className="nav-notification-request" key={request.friendship_id}>
                  <span>
                    <strong>
                      <PlayerLink username={request.username}>
                        @{request.username}
                      </PlayerLink>
                    </strong> sent you a friend request
                  </span>
                  <div className="nav-notification-actions">
                    <button
                      type="button"
                      className="pixel-btn pixel-btn--gold nav-notifications-small-btn"
                      disabled={busyRequestId === request.friendship_id}
                      onClick={() => respondToRequest(request, true)}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="pixel-btn pixel-btn--ghost nav-notifications-small-btn"
                      disabled={busyRequestId === request.friendship_id}
                      onClick={() => respondToRequest(request, false)}
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

export default FriendNotifications
