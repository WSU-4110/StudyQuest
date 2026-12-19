import PlayerLink from './PlayerLink.jsx'
import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { ensureUserProfile } from '../lib/userProfile.js'
import { supabase } from '../lib/supabaseClient.js'

export const MIN_PLAYER_QUERY = 2

// Player search results under the home page search box, with buttons to add,
// accept, decline or remove friends, then your friend requests and friends.
// `search` is { term, id }: each new id runs the search again.
function FriendsSearch({ search, onClose }) {
  const { session } = useAuth()
  const authId = session?.user?.id
  const [ownUserdataId, setOwnUserdataId] = useState(null)
  const [friendships, setFriendships] = useState([])
  const [outcome, setOutcome] = useState({ id: null, results: [], error: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const term = search.term
  const tooShort = term.length < MIN_PLAYER_QUERY
  const isSearching = !tooShort && outcome.id !== search.id

  async function refreshFriendships() {
    const { data, error: requestError } = await supabase.rpc('get_my_friendships')
    if (requestError) throw requestError
    setFriendships(data ?? [])
  }

  useEffect(() => {
    if (!session) return

    let cancelled = false

    async function load() {
      try {
        await ensureUserProfile(session)

        const { data, error: profileError } = await supabase
          .from('users')
          .select('userdata_id')
          .eq('auth_user_id', session.user.id)
          .single()

        if (profileError) throw profileError
        if (!cancelled) setOwnUserdataId(data.userdata_id)

        const { data: relations, error: relationsError } = await supabase
          .rpc('get_my_friendships')

        if (relationsError) throw relationsError
        if (!cancelled) setFriendships(relations ?? [])
      } catch (loadError) {
        if (!cancelled) setError(loadError.message)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!authId || tooShort) return

    let cancelled = false

    async function run() {
      try {
        const { data, error: searchError } = await supabase.rpc('search_users', {
          p_query: term,
        })

        if (searchError) throw searchError
        if (!cancelled) setOutcome({ id: search.id, results: data ?? [], error: '' })
      } catch (searchError) {
        if (!cancelled) {
          setOutcome({ id: search.id, results: [], error: searchError.message })
        }
      }
    }

    run()

    return () => {
      cancelled = true
    }
  }, [authId, search.id, term, tooShort])

  async function runAction(action, user, relation) {
    setBusy(true)
    setError('')

    try {
      if (action === 'send') {
        const { error: insertError } = await supabase
          .from('friendships')
          .insert({
            requester: ownUserdataId,
            addressee: user.userdata_id,
          })

        if (insertError) throw insertError
      } else if (action === 'accept') {
        const { data, error: updateError } = await supabase
          .from('friendships')
          .update({ status: 'accepted' })
          .eq('friends_id', relation.friendship_id)
          .eq('status', 'pending')
          .select('friends_id')
          .maybeSingle()

        if (updateError) throw updateError
        if (!data) throw new Error('That request is no longer available.')
      } else {
        const { data, error: deleteError } = await supabase
          .from('friendships')
          .delete()
          .eq('friends_id', relation.friendship_id)
          .select('friends_id')
          .maybeSingle()

        if (deleteError) throw deleteError
        if (!data) throw new Error('That friendship is no longer available.')
      }

      await refreshFriendships()
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      setBusy(false)
    }
  }

  if (!session) return null

  const results = outcome.id === search.id ? outcome.results : []
  const searchError = outcome.id === search.id ? outcome.error : ''
  const incoming = friendships.filter(
    (item) => item.status === 'pending' && item.direction === 'received',
  )
  const accepted = friendships.filter((item) => item.status === 'accepted')

  function renderAction(user, username) {
    const relation = friendships.find(
      (item) => item.other_userdata_id === user.userdata_id,
    )
    const gold = 'pixel-btn pixel-btn--gold player-search-btn'
    const ghost = 'pixel-btn pixel-btn--ghost player-search-btn'

    if (!relation) {
      return (
        <button
          type="button"
          className={gold}
          aria-label={`Add @${username} as a friend`}
          disabled={busy || !ownUserdataId}
          onClick={() => runAction('send', user)}
        >
          Add
        </button>
      )
    }

    if (relation.status === 'accepted') {
      return (
        <button
          type="button"
          className={ghost}
          aria-label={`Remove @${username} from your friends`}
          disabled={busy}
          onClick={() => runAction('remove', user, relation)}
        >
          Remove
        </button>
      )
    }

    if (relation.status === 'pending' && relation.direction === 'received') {
      return (
        <>
          <button
            type="button"
            className={gold}
            aria-label={`Accept @${username}'s friend request`}
            disabled={busy}
            onClick={() => runAction('accept', user, relation)}
          >
            Accept
          </button>
          <button
            type="button"
            className={ghost}
            aria-label={`Decline @${username}'s friend request`}
            disabled={busy}
            onClick={() => runAction('decline', user, relation)}
          >
            Decline
          </button>
        </>
      )
    }

    if (relation.status === 'pending') {
      return <span className="player-search-status">Request sent</span>
    }
    return <span className="player-search-status">Unavailable</span>
  }

  function renderRow(key, user, username) {
    return (
      <li className="player-search-row" key={key}>
        <span className="player-search-initial px-round" aria-hidden="true">
          {username.charAt(0).toUpperCase()}
        </span>
        <span className="player-search-name">
          <PlayerLink username={username}>@{username}</PlayerLink>
        </span>
        <span className="player-search-actions">{renderAction(user, username)}</span>
      </li>
    )
  }

  return (
    <section
      className="player-search pixel-panel px-round px-round--drop"
      aria-label="Player search results"
    >
      <div className="player-search-head">
        <h2 className="player-search-title">
          {tooShort ? 'Search players' : `Players matching "${term}"`}
        </h2>
        <button
          type="button"
          className="pixel-btn pixel-btn--ghost player-search-btn"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      {(error || searchError) && (
        <p className="player-search-error" role="alert">
          {error || searchError}
        </p>
      )}
      {tooShort && (
        <p className="player-search-note">
          Enter at least {MIN_PLAYER_QUERY} characters to search.
        </p>
      )}
      {isSearching && (
        <p className="player-search-note" role="status">
          Searching usernames...
        </p>
      )}
      {!tooShort && !isSearching && !searchError && results.length === 0 && (
        <p className="player-search-note">No players found matching "{term}".</p>
      )}

      {results.length > 0 && (
        <ul className="player-search-list">
          {results.map((user) => renderRow(user.userdata_id, user, user.username))}
        </ul>
      )}

      {incoming.length > 0 && (
        <>
          <h3 className="player-search-subtitle">Friend requests</h3>
          <ul className="player-search-list">
            {incoming.map((item) =>
              renderRow(item.friendship_id, { userdata_id: item.other_userdata_id }, item.username),
            )}
          </ul>
        </>
      )}

      {accepted.length > 0 && (
        <>
          <h3 className="player-search-subtitle">Your friends</h3>
          <ul className="player-search-list">
            {accepted.map((item) =>
              renderRow(item.friendship_id, { userdata_id: item.other_userdata_id }, item.username),
            )}
          </ul>
        </>
      )}
    </section>
  )
}

export default FriendsSearch
