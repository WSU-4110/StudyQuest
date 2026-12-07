import { supabase } from '../lib/supabaseClient.js'

const PROFILE_FIELDS =
  'user_id, userdata_id, username, bio, xp, level, joined_at, quizzes_taken, games_played, average_score, best_streak, equipped'

// Retrieve the currently signed-in user's profile.
export async function getMyProfile() {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }

  const { data: authData, error: authError } =
    await supabase.auth.getUser()

  if (authError) {
    throw new Error(authError.message)
  }

  if (!authData?.user) {
    throw new Error('You must be signed in.')
  }

  const { data: user, error: userError } = await supabase
    .from('users')
    .select('user_id')
    .eq('auth_user_id', authData.user.id)
    .maybeSingle()

  if (userError) {
    throw new Error(userError.message)
  }

  if (!user) {
    throw new Error('Your profile could not be found.')
  }

  const { data, error } = await supabase
    .from('public_profiles')
    .select(PROFILE_FIELDS)
    .eq('user_id', user.user_id)
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// Retrieve another user's public profile by username.
export async function getPublicProfile(username) {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }

  const normalizedUsername = username?.trim()

  if (!normalizedUsername) {
    throw new Error('A username is required.')
  }

  const { data, error } = await supabase
    .from('public_profiles')
    .select(PROFILE_FIELDS)
    .eq('username', normalizedUsername)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error('Profile not found.')
  }

  return data
}

// Check whether a username is available.
export async function isUsernameAvailable(username) {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }

  const { data, error } = await supabase.rpc(
    'is_username_available',
    {
      p_username: username.trim(),
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  return data === true
}

// Update the authenticated user's profile.
export async function updateProfile(username, bio) {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }

  const { error } = await supabase.rpc('update_profile', {
    p_username: username.trim(),
    p_bio: bio.trim(),
  })

  if (error) {
    throw new Error(error.message)
  }
}