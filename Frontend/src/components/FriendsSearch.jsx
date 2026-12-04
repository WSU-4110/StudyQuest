import { useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { ensureUserProfile } from '../lib/userProfile.js'
import { supabase } from '../lib/supabaseClient.js'

function FriendsSearch() {
  const { session } = useAuth()
  const [ownUserdataId, setOwnUserdataId] = useState(null)
  const [friendships, setFriendships] = useState([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState('')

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

  async function search(event) {
    event.preventDefault()
    setOpen(true)
    setError('')
    setResults([])

    const term = query.trim()
    if (term.length < 2) {
      setHasSearched(false)
      setError('Enter at least 2 characters to search.')
      return
    }

    setHasSearched(true)
    setIsSearching(true)

    try {
      const { data, error: searchError } = await supabase.rpc('search_users', {
        p_query: term,
      })

      if (searchError) throw searchError
      setResults(data ?? [])
    } catch (searchError) {
      setError(searchError.message)
    } finally {
      setIsSearching(false)
    }
  }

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

  const incoming = friendships.filter(
    (item) => item.status === 'pending' && item.direction === 'received',
  )
  const accepted = friendships.filter((item) => item.status === 'accepted')

  function renderAction(user) {
    const relation = friendships.find(
      (item) => item.other_userdata_id === user.userdata_id,
    )

    if (!relation) {
      return (
        <button disabled={busy || !ownUserdataId} onClick={() => runAction('send', user)}>
          Add
        </button>
      )
    }

    if (relation.status === 'accepted') {
      return (
        <button disabled={busy} onClick={() => runAction('remove', user, relation)}>
          Remove friend
        </button>
      )
    }

    if (relation.status === 'pending' && relation.direction === 'received') {
      return (
        <>
          <button disabled={busy} onClick={() => runAction('accept', user, relation)}>
            Accept
          </button>
          <button disabled={busy} onClick={() => runAction('decline', user, relation)}>
            Decline
          </button>
        </>
      )
    }

    if (relation.status === 'pending') return <span>Request sent</span>
    return <span>Unavailable</span>
  }

  return (
    <div className="friend-search">
      <form className="friend-search-form" onSubmit={search}>
        <input
          aria-label="Search users by username"
          placeholder="Search users..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setOpen(true)}
        />
        <button type="submit" disabled={isSearching}>
          {isSearching ? 'Searching...' : 'Search'}
        </button>
      </form>

      {open && (
        <section className="friend-search-panel" aria-label="Friends and search results">
          <button type="button" className="friend-search-close" onClick={() => setOpen(false)}>
            Close
          </button>

          {error && <p role="alert">{error}</p>}
          {isSearching && <p role="status">Searching usernames...</p>}
          {hasSearched && !isSearching && !error && results.length === 0 && (
            <p>No users found matching "{query.trim()}".</p>
          )}

          {incoming.length > 0 && (
            <div>
              <h3>Incoming requests</h3>
              {incoming.map((item) => (
                <div className="friend-search-row" key={item.friendship_id}>
                  <span>{item.username}</span>
                  <span>{renderAction({ userdata_id: item.other_userdata_id })}</span>
                </div>
              ))}
            </div>
          )}

          {accepted.length > 0 && (
            <div>
              <h3>Friends</h3>
              {accepted.map((item) => (
                <div className="friend-search-row" key={item.friendship_id}>
                  <span>{item.username}</span>
                  <span>{renderAction({ userdata_id: item.other_userdata_id })}</span>
                </div>
              ))}
            </div>
          )}

          {results.length > 0 && (
            <div className="friend-search-results">
              <h3>Search results</h3>
              {results.map((user) => (
                <article className="friend-search-preview" key={user.userdata_id}>
                  <div className="friend-search-avatar" aria-hidden="true">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="friend-search-preview-username">
                    @{user.username}
                  </span>
                  <div className="friend-search-preview-action">
                    {renderAction(user)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export default FriendsSearch