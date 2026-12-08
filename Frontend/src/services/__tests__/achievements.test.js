import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../lib/supabaseClient.js', () => ({
  supabase: {
    rpc: vi.fn(),
  },
}))

import { supabase } from '../../lib/supabaseClient.js'

import {
  TOTAL_ACHIEVEMENTS,
  DEFAULT_TITLE,
  refreshMyAchievements,
  getMyEarnedTitles,
  setProfileTitle,
  getProfileAchievements,
} from '../achievements.js'

beforeEach(() => {
  vi.resetAllMocks()
})

describe('Achievement constants', () => {
  it('defines 10 total achievements', () => {
    expect(TOTAL_ACHIEVEMENTS).toBe(10)
  })

  it('defines Novice as the default title', () => {
    expect(DEFAULT_TITLE).toBe('Novice')
  })
})

describe('refreshMyAchievements', () => {
  it('calls the correct Supabase RPC', async () => {
    supabase.rpc.mockResolvedValue({
      data: 1,
      error: null,
    })

    await refreshMyAchievements()

    expect(supabase.rpc).toHaveBeenCalledWith(
      'refresh_my_achievements'
    )
  })

  it('returns the number of newly unlocked achievements', async () => {
    supabase.rpc.mockResolvedValue({
      data: 3,
      error: null,
    })

    expect(await refreshMyAchievements()).toBe(3)
  })

  it('returns zero when no new achievements are unlocked', async () => {
    supabase.rpc.mockResolvedValue({
      data: 0,
      error: null,
    })

    expect(await refreshMyAchievements()).toBe(0)
  })

  it.each([null, undefined])(
    'returns zero when data is %s',
    async (data) => {
      supabase.rpc.mockResolvedValue({
        data,
        error: null,
      })

      expect(await refreshMyAchievements()).toBe(0)
    }
  )

  it('throws a Supabase error', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Achievement refresh failed' },
    })

    await expect(refreshMyAchievements()).rejects.toThrow(
      'Achievement refresh failed'
    )
  })
})

describe('getMyEarnedTitles', () => {
  it('calls the correct Supabase RPC', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    await getMyEarnedTitles()

    expect(supabase.rpc).toHaveBeenCalledWith(
      'get_my_earned_titles'
    )
  })

  it('returns earned titles', async () => {
    const titles = [
      {
        achievement_id: 'first_steps',
        title: 'Apprentice',
        unlocked_at: '2026-12-07T12:00:00Z',
        is_selected: false,
      },
      {
        achievement_id: 'on_a_roll',
        title: 'Streak Seeker',
        unlocked_at: '2026-12-07T12:00:00Z',
        is_selected: true,
      },
    ]

    supabase.rpc.mockResolvedValue({
      data: titles,
      error: null,
    })

    expect(await getMyEarnedTitles()).toEqual(titles)
  })

  it('returns an empty array when no titles are earned', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    expect(await getMyEarnedTitles()).toEqual([])
  })

  it.each([null, undefined])(
    'returns an empty array when data is %s',
    async (data) => {
      supabase.rpc.mockResolvedValue({
        data,
        error: null,
      })

      expect(await getMyEarnedTitles()).toEqual([])
    }
  )

  it('preserves the selected title indicator', async () => {
    supabase.rpc.mockResolvedValue({
      data: [
        {
          achievement_id: 'first_steps',
          title: 'Apprentice',
          is_selected: true,
        },
      ],
      error: null,
    })

    const titles = await getMyEarnedTitles()

    expect(titles[0].is_selected).toBe(true)
  })

  it('throws a Supabase error', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Failed to retrieve titles' },
    })

    await expect(getMyEarnedTitles()).rejects.toThrow(
      'Failed to retrieve titles'
    )
  })
})

describe('setProfileTitle', () => {
  it('selects an earned title', async () => {
    supabase.rpc.mockResolvedValue({
      error: null,
    })

    await setProfileTitle('first_steps')

    expect(supabase.rpc).toHaveBeenCalledWith(
      'set_profile_title',
      {
        p_achievement_id: 'first_steps',
      }
    )
  })

  it('supports selecting a different earned title', async () => {
    supabase.rpc.mockResolvedValue({
      error: null,
    })

    await setProfileTitle('on_a_roll')

    expect(supabase.rpc).toHaveBeenCalledWith(
      'set_profile_title',
      {
        p_achievement_id: 'on_a_roll',
      }
    )
  })

  it('restores the default title using null', async () => {
    supabase.rpc.mockResolvedValue({
      error: null,
    })

    await setProfileTitle(null)

    expect(supabase.rpc).toHaveBeenCalledWith(
      'set_profile_title',
      {
        p_achievement_id: null,
      }
    )
  })

  it('trims whitespace from achievement IDs', async () => {
    supabase.rpc.mockResolvedValue({
      error: null,
    })

    await setProfileTitle('  first_steps  ')

    expect(supabase.rpc).toHaveBeenCalledWith(
      'set_profile_title',
      {
        p_achievement_id: 'first_steps',
      }
    )
  })

  it('resolves successfully without returning data', async () => {
    supabase.rpc.mockResolvedValue({
      error: null,
    })

    await expect(
      setProfileTitle('first_steps')
    ).resolves.toBeUndefined()
  })

  it.each([
    '',
    '   ',
    '\t\n',
    undefined,
    123,
    0,
    true,
    false,
    {},
    [],
  ])('rejects invalid achievement ID: %j', async (id) => {
    await expect(setProfileTitle(id)).rejects.toThrow(
      'Invalid achievement ID'
    )

    expect(supabase.rpc).not.toHaveBeenCalled()
  })

  it('propagates rejection of an unearned title', async () => {
    supabase.rpc.mockResolvedValue({
      error: {
        message: 'You have not earned this title',
      },
    })

    await expect(
      setProfileTitle('study_legend')
    ).rejects.toThrow('You have not earned this title')
  })

  it('throws a Supabase error', async () => {
    supabase.rpc.mockResolvedValue({
      error: { message: 'Failed to update title' },
    })

    await expect(
      setProfileTitle('first_steps')
    ).rejects.toThrow('Failed to update title')
  })
})

describe('getProfileAchievements', () => {
  it('calls the correct RPC with the player ID', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    await getProfileAchievements(5)

    expect(supabase.rpc).toHaveBeenCalledWith(
      'get_profile_achievements',
      {
        p_user_id: 5,
      }
    )
  })

  it('returns the requested players achievements', async () => {
    const achievements = [
      {
        achievement_id: 'first_steps',
        name: 'First Steps',
        description: 'Complete your first quiz.',
        title: 'Apprentice',
        unlocked_at: '2026-12-07T12:00:00Z',
      },
      {
        achievement_id: 'game_beginner',
        name: 'Game Beginner',
        description: 'Complete your first game.',
        title: 'Adventurer',
        unlocked_at: '2026-12-07T12:00:00Z',
      },
    ]

    supabase.rpc.mockResolvedValue({
      data: achievements,
      error: null,
    })

    expect(await getProfileAchievements(5)).toEqual(
      achievements
    )
  })

  it('returns an empty array for a new player', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    expect(await getProfileAchievements(1)).toEqual([])
  })

  it.each([null, undefined])(
    'returns an empty array when data is %s',
    async (data) => {
      supabase.rpc.mockResolvedValue({
        data,
        error: null,
      })

      expect(await getProfileAchievements(5)).toEqual([])
    }
  )

  it.each([
    0,
    -1,
    -100,
    1.5,
    NaN,
    Infinity,
    '5',
    '',
    null,
    undefined,
    true,
    false,
    {},
    [],
  ])('rejects invalid player ID: %j', async (id) => {
    await expect(
      getProfileAchievements(id)
    ).rejects.toThrow('Invalid user ID')

    expect(supabase.rpc).not.toHaveBeenCalled()
  })

  it('accepts the minimum valid player ID', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    await getProfileAchievements(1)

    expect(supabase.rpc).toHaveBeenCalledWith(
      'get_profile_achievements',
      {
        p_user_id: 1,
      }
    )
  })

  it('throws a Supabase error', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Failed to retrieve achievements' },
    })

    await expect(
      getProfileAchievements(5)
    ).rejects.toThrow('Failed to retrieve achievements')
  })
})