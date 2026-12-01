import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { supabase } from '../../lib/supabaseClient.js'
import { awardRewards, getPlayerRewards } from '../rewards.js'

// Mock Supabase to prevent changes to the live database.
vi.mock('../../lib/supabaseClient.js', () => ({
  supabase: {
    rpc: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
  },
}))

const completionId = 'test-completion-id'
const totals = { xp: 120, level: 1, currency: 50 }
const dispatchEvent = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()

  vi.stubGlobal('window', { dispatchEvent })

  supabase.rpc.mockResolvedValue({
    data: [totals],
    error: null,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('awardRewards', () => {
  it('rejects an unknown activity', async () => {
    await expect(
      awardRewards('invalid', {}, completionId)
    ).rejects.toThrow('Unknown activity: invalid')

    expect(supabase.rpc).not.toHaveBeenCalled()
  })

  it('rejects a missing completion ID', async () => {
    await expect(
      awardRewards('quiz')
    ).rejects.toThrow('A completion ID is required')
  })

  it('uses default quiz rewards', async () => {
    await awardRewards('quiz', {}, completionId)

    expect(supabase.rpc).toHaveBeenCalledWith(
      'award_activity_rewards',
      {
        p_completion_id: completionId,
        p_activity_type: 'quiz',
        p_xp: 20,
        p_currency: 10,
      }
    )
  })

  it('uses default game rewards', async () => {
    await awardRewards('game', {}, completionId)

    expect(supabase.rpc).toHaveBeenCalledWith(
      'award_activity_rewards',
      {
        p_completion_id: completionId,
        p_activity_type: 'game',
        p_xp: 30,
        p_currency: 15,
      }
    )
  })

  it('accepts custom reward amounts', async () => {
    await awardRewards(
      'game',
      { xp: 100, currency: 25 },
      completionId
    )

    expect(supabase.rpc).toHaveBeenCalledWith(
      'award_activity_rewards',
      {
        p_completion_id: completionId,
        p_activity_type: 'game',
        p_xp: 100,
        p_currency: 25,
      }
    )
  })

  it.each([
    { xp: -1, currency: 10 },
    { xp: 20, currency: -1 },
    { xp: 1.5, currency: 10 },
    { xp: 20, currency: 1.5 },
    { xp: 501, currency: 10 },
    { xp: 20, currency: 101 },
  ])('rejects invalid rewards: %j', async (reward) => {
    await expect(
      awardRewards('game', reward, completionId)
    ).rejects.toThrow('Invalid reward amounts')

    expect(supabase.rpc).not.toHaveBeenCalled()
  })

  it.each([
    { xp: 0, currency: 0 },
    { xp: 500, currency: 100 },
  ])('accepts boundary rewards: %j', async (reward) => {
    await expect(
      awardRewards('game', reward, completionId)
    ).resolves.toEqual(totals)
  })

  it('handles an array response', async () => {
    const result = await awardRewards(
      'quiz', {}, completionId
    )

    expect(result).toEqual(totals)
  })

  it('handles an object response', async () => {
    supabase.rpc.mockResolvedValue({
      data: totals,
      error: null,
    })

    const result = await awardRewards(
      'quiz', {}, completionId
    )

    expect(result).toEqual(totals)
  })

  it('throws when the RPC returns an error', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Database error' },
    })

    await expect(
      awardRewards('quiz', {}, completionId)
    ).rejects.toThrow('Database error')

    expect(dispatchEvent).not.toHaveBeenCalled()
  })

  it('throws when no reward totals are returned', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    await expect(
      awardRewards('quiz', {}, completionId)
    ).rejects.toThrow('Could not award rewards')
  })

  it('dispatches the rewards-updated event', async () => {
    await awardRewards('quiz', {}, completionId)

    expect(dispatchEvent).toHaveBeenCalledTimes(1)

    expect(dispatchEvent.mock.calls[0][0].type)
      .toBe('studyquest:rewards-updated')
  })
})

describe('getPlayerRewards', () => {
  const playerId = 'test-user-id'
  const playerRewards = {
    xp: 750,
    level: 2,
    currency: 100,
  }

  let selectMock
  let eqMock
  let singleMock

  beforeEach(() => {
    singleMock = vi.fn().mockResolvedValue({
      data: {
        currencycosmetics: playerRewards,
      },
      error: null,
    })

    eqMock = vi.fn().mockReturnValue({
      single: singleMock,
    })

    selectMock = vi.fn().mockReturnValue({
      eq: eqMock,
    })

    supabase.from.mockReturnValue({
      select: selectMock,
    })

    supabase.auth.getUser.mockResolvedValue({
      data: {
        user: { id: playerId },
      },
      error: null,
    })
  })

  it('returns null when the user is signed out', async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    })

    await expect(getPlayerRewards()).resolves.toBeNull()

    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('returns the player rewards', async () => {
    await expect(getPlayerRewards())
      .resolves.toEqual(playerRewards)
  })

  it('queries the correct table and user ID', async () => {
    await getPlayerRewards()

    expect(supabase.from).toHaveBeenCalledWith('users')

    expect(selectMock).toHaveBeenCalledWith(
      'currencycosmetics(xp, level, currency)'
    )

    expect(eqMock).toHaveBeenCalledWith(
      'auth_user_id', playerId
    )

    expect(singleMock).toHaveBeenCalledTimes(1)
  })

  it('throws when authentication fails', async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: null,
      error: { message: 'Authentication error' },
    })

    await expect(getPlayerRewards())
      .rejects.toThrow('Authentication error')

    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('throws when the database query fails', async () => {
    singleMock.mockResolvedValue({
      data: null,
      error: { message: 'Query error' },
    })

    await expect(getPlayerRewards())
      .rejects.toThrow('Query error')
  })

  it('throws when the rewards profile is missing', async () => {
    singleMock.mockResolvedValue({
      data: { currencycosmetics: null },
      error: null,
    })

    await expect(getPlayerRewards())
      .rejects.toThrow('Player rewards profile not found')
  })

  it('throws when no player data is returned', async () => {
    singleMock.mockResolvedValue({
      data: null,
      error: null,
    })

    await expect(getPlayerRewards())
      .rejects.toThrow('Player rewards profile not found')
  })
})