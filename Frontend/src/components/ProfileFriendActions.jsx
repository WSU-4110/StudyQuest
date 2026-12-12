import { useEffect, useRef, useState } from 'react'
import {
  getFriendship,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriendship,
} from '../services/friendships.js'

export default function ProfileFriendActions({
  ownUserdataId,
  otherUserdataId,
}) {
  const [friendship, setFriendship] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const requestVersion = useRef(0)
  const actionInProgress = useRef(false)

  useEffect(() => {
    const version = ++requestVersion.current

    actionInProgress.current = false
    setFriendship(null)
    setLoading(true)
    setBusy(false)
    setError('')
    setLoadFailed(false)

    async function loadFriendship() {
      try {
        const data = await getFriendship(otherUserdataId)

        if (requestVersion.current === version) {
          setFriendship(data)
        }
      } catch (err) {
        if (requestVersion.current === version) {
          setLoadFailed(true)
          setError(
            err.message || 'Failed to load friendship.'
          )
        }
      } finally {
        if (requestVersion.current === version) {
          setLoading(false)
        }
      }
    }

    loadFriendship()

    return () => {
      requestVersion.current += 1
    }
  }, [ownUserdataId, otherUserdataId, reloadKey])

  async function handleAction(action) {
    if (
      actionInProgress.current ||
      loading ||
      loadFailed ||
      !ownUserdataId ||
      ownUserdataId === otherUserdataId
    ) {
      return
    }

    if (
      action === 'remove' &&
      !window.confirm('Remove this player from your friends?')
    ) {
      return
    }

    const version = requestVersion.current

    actionInProgress.current = true
    setBusy(true)
    setError('')

    try {
      if (action === 'send' && !friendship) {
        await sendFriendRequest(
          ownUserdataId,
          otherUserdataId
        )
      } else if (
        action === 'accept' &&
        friendship?.status === 'pending' &&
        friendship.direction === 'received'
      ) {
        await acceptFriendRequest(
          friendship.friendship_id
        )
      } else if (
        action === 'decline' &&
        friendship?.status === 'pending' &&
        friendship.direction === 'received'
      ) {
        await removeFriendship(
          friendship.friendship_id,
          'pending'
        )
      } else if (
        action === 'remove' &&
        friendship?.status === 'accepted'
      ) {
        await removeFriendship(
          friendship.friendship_id,
          'accepted'
        )
      }

      const updatedFriendship = await getFriendship(
        otherUserdataId
      )

      if (requestVersion.current === version) {
        setFriendship(updatedFriendship)
      }
    } catch (err) {
      if (requestVersion.current === version) {
        setError(
          err.message || 'Friendship action failed.'
        )

        try {
          const latestFriendship = await getFriendship(
            otherUserdataId
          )

          if (requestVersion.current === version) {
            setFriendship(latestFriendship)
          }
        } catch {
          if (requestVersion.current === version) {
            setLoadFailed(true)
          }
        }
      }
    } finally {
      if (requestVersion.current === version) {
        actionInProgress.current = false
        setBusy(false)
      }
    }
  }

  if (
    !ownUserdataId ||
    !otherUserdataId ||
    ownUserdataId === otherUserdataId
  ) {
    return null
  }

  function renderActions() {
    if (loading) {
      return (
        <button
          type="button"
          className="pixel-btn"
          disabled
        >
          Loading...
        </button>
      )
    }

    if (loadFailed) {
      return (
        <button
          type="button"
          className="pixel-btn"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          Retry
        </button>
      )
    }

    if (!friendship) {
      return (
        <button
          type="button"
          className="pixel-btn pixel-btn--gold"
          disabled={busy}
          onClick={() => handleAction('send')}
        >
          {busy ? 'Sending...' : 'Add Friend'}
        </button>
      )
    }

    if (friendship.status === 'accepted') {
      return (
        <>
          <span className="profile-friend-status">
            Friends
          </span>

          <button
            type="button"
            className="pixel-btn profile-friend-remove"
            disabled={busy}
            onClick={() => handleAction('remove')}
          >
            {busy ? 'Updating...' : 'Remove Friend'}
          </button>
        </>
      )
    }

    if (friendship.status === 'pending') {
      if (friendship.direction === 'sent') {
        return (
          <button
            type="button"
            className="pixel-btn"
            disabled
          >
            Request Sent
          </button>
        )
      }

      if (friendship.direction === 'received') {
        return (
          <>
            <span className="profile-friend-status">
              Incoming Friend Request
            </span>

            <button
              type="button"
              className="pixel-btn pixel-btn--gold"
              disabled={busy}
              onClick={() => handleAction('accept')}
            >
              Accept
            </button>

            <button
              type="button"
              className="pixel-btn profile-friend-remove"
              disabled={busy}
              onClick={() => handleAction('decline')}
            >
              Decline
            </button>
          </>
        )
      }
    }

    return (
      <button
        type="button"
        className="pixel-btn"
        disabled
      >
        Unavailable
      </button>
    )
  }

  return (
    <div
      className="profile-friend-actions"
      aria-busy={loading || busy}
    >
      <div className="profile-friend-buttons">
        {renderActions()}
      </div>

      {error && (
        <p
          className="profile-friend-error px-round"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  )
}