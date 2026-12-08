import { supabase } from '../lib/supabaseClient.js'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }
}

function validateId(id) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Invalid friendship or player ID.')
  }
}

// Retrieve all friendships belonging to the signed-in player.
export async function getMyFriendships() {
  requireSupabase()

  const { data, error } = await supabase.rpc(
    'get_my_friendships'
  )

  if (error) {
    throw new Error(error.message)
  }

  return data ?? []
}

// Retrieve the relationship with a specific player.
export async function getFriendship(otherUserdataId) {
  validateId(otherUserdataId)

  const friendships = await getMyFriendships()

  return friendships.find(
    (friendship) =>
      friendship.other_userdata_id === otherUserdataId
  ) ?? null
}

// Send a friend request to another player.
export async function sendFriendRequest(
  requesterId,
  addresseeId
) {
  requireSupabase()
  validateId(requesterId)
  validateId(addresseeId)

  if (requesterId === addresseeId) {
    throw new Error(
      'You cannot send a friend request to yourself.'
    )
  }

  const { error } = await supabase
    .from('friendships')
    .insert({
      requester: requesterId,
      addressee: addresseeId,
    })

  if (error) {
    if (error.code === '23505') {
      throw new Error(
        'A friendship or friend request already exists.'
      )
    }

    throw new Error(error.message)
  }
}

// Accept an incoming pending friend request.
export async function acceptFriendRequest(friendshipId) {
  requireSupabase()
  validateId(friendshipId)

  const { data, error } = await supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('friends_id', friendshipId)
    .eq('status', 'pending')
    .select('friends_id')
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error(
      'This friend request is no longer available.'
    )
  }
}

// Decline a pending request or remove an accepted friend.
export async function removeFriendship(
  friendshipId,
  expectedStatus
) {
  requireSupabase()
  validateId(friendshipId)

  if (!['pending', 'accepted'].includes(expectedStatus)) {
    throw new Error('Invalid friendship status.')
  }

  const { data, error } = await supabase
    .from('friendships')
    .delete()
    .eq('friends_id', friendshipId)
    .eq('status', expectedStatus)
    .select('friends_id')
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error(
      'This friendship is no longer available.'
    )
  }
}