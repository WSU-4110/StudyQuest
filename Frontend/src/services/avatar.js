import { supabase } from '../lib/supabaseClient.js'
import { ensureUserProfile } from '../lib/userProfile.js'

function db() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

// Returns the saved avatar JSON ({} for a player who hasn't made one yet).
export async function loadAvatar(session) {
  await ensureUserProfile(session) // makes sure the player has a users row
  const { data, error } = await db()
    .from('users')
    .select('avatar')
    .eq('auth_user_id', session.user.id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data?.avatar ?? {}
}

export async function saveAvatar(session, avatar) {
  await ensureUserProfile(session)
  const { data, error } = await db()
    .from('users')
    .update({ avatar })
    .eq('auth_user_id', session.user.id)
    .select('avatar')
    .maybeSingle()
  if (error) throw new Error(error.message)
  // No error but no row back means nothing was saved.
  if (!data) throw new Error('Could not save your avatar. Please sign in again and retry.')

  // The navbar listens for this and redraws the avatar.
  window.dispatchEvent(new Event('studyquest:avatar-updated'))
  return data.avatar
}