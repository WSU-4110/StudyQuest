import { supabase } from '../lib/supabaseClient.js'

export const TOTAL_ACHIEVEMENTS = 10
export const DEFAULT_TITLE = 'Novice'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured')
  }
}

// Refresh the current player's eligible achievements.
export async function refreshMyAchievements() {
  requireSupabase()

  const { data, error } = await supabase.rpc(
    'refresh_my_achievements'
  )

  if (error) {
    throw new Error(error.message)
  }

  return data ?? 0
}

// Retrieve all titles earned by the current player.
export async function getMyEarnedTitles() {
  requireSupabase()

  const { data, error } = await supabase.rpc(
    'get_my_earned_titles'
  )

  if (error) {
    throw new Error(error.message)
  }

  return data ?? []
}

// Select an earned title or restore the default title.
export async function setProfileTitle(achievementId) {
  requireSupabase()

  if (
    achievementId !== null &&
    (
      typeof achievementId !== 'string' ||
      achievementId.trim() === ''
    )
  ) {
    throw new Error('Invalid achievement ID')
  }

  const { error } = await supabase.rpc(
    'set_profile_title',
    {
      p_achievement_id:
        achievementId === null
          ? null
          : achievementId.trim(),
    }
  )

  if (error) {
    throw new Error(error.message)
  }
}

// Retrieve achievements displayed on a player's profile.
export async function getProfileAchievements(userId) {
  requireSupabase()

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid user ID')
  }

  const { data, error } = await supabase.rpc(
    'get_profile_achievements',
    {
      p_user_id: userId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  return data ?? []
}