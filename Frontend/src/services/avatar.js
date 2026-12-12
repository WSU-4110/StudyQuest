import { supabase } from '../lib/supabaseClient.js'
import { normalizeAvatar } from '../lib/avatarOptions.js'

function db() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

// The saved users.avatar, {} if the player hasn't made one, or null if the
// player has no users row yet.
export async function loadMyAvatar(authUserId) {
  const { data, error } = await db()
    .from('users')
    .select('avatar')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? data.avatar ?? {} : null
}

export async function saveMyAvatar(authUserId, avatar) {
  const { data, error } = await db()
    .from('users')
    .update({ avatar: normalizeAvatar(avatar) })
    .eq('auth_user_id', authUserId)
    .select('avatar')
    .maybeSingle()
  if (error) throw new Error(error.message)
  // No error but no row back means nothing was saved.
  if (!data) throw new Error('Your avatar could not be saved.')

  window.dispatchEvent(new Event('studyquest:avatar-updated'))
  return data.avatar
}
