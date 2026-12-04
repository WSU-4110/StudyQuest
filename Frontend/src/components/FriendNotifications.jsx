import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { supabase } from '../lib/supabaseClient.js'

function FriendNotifications() {
  const { session } = useAuth()
  const [requests, setRequests] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busyRequestId, setBusyRequestId] = useState(null)
  const [error, setError] = useState('')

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
    <div className="nav-notifications">
      <button
        type="button"
        className="nav-notifications-button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={
          requests.length
            ? `Notifications, ${requests.length} pending friend requests`
            : 'Notifications'
        }
        onClick={() => {
          const nextOpen = !open
          setOpen(nextOpen)
          if (nextOpen) loadIncomingRequests(true)
        }}
      >
        Notifications
        {requests.length > 0 && (
          <span className="nav-notification-count">{requests.length}</span>
        )}
      </button>

      {open && (
        <section className="nav-notifications-panel" aria-label="Notifications">
          <div className="nav-notifications-heading">
            <h2>Friend requests</h2>
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>

          {error && <p role="alert">{error}</p>}
          {loading && <p role="status">Loading notifications...</p>}
          {!loading && !error && requests.length === 0 && (
            <p>No new friend requests.</p>
          )}

          {!loading && requests.map((request) => (
            <div className="nav-notification-request" key={request.friendship_id}>
              <span>@{request.username} sent you a friend request</span>
              <div>
                <button
                  type="button"
                  disabled={busyRequestId === request.friendship_id}
                  onClick={() => respondToRequest(request, true)}
                >
                  Accept
                </button>
                <button
                  type="button"
                  disabled={busyRequestId === request.friendship_id}
                  onClick={() => respondToRequest(request, false)}
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

export default FriendNotifications
