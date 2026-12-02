import { describe, it, expect, vi } from 'vitest'
import { calculateRewards } from '../rewards.js'

describe('calculateRewards', () => {
  it('returns the correct XP for a normal result', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(150),
    }

    expect(calculateRewards(mode, {}))
      .toEqual({ xp: 150 })
  })

  it('caps XP at 500', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(750),
    }

    expect(calculateRewards(mode, {}))
      .toEqual({ xp: 500 })
  })

  it('converts negative XP to zero', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(-50),
    }

    expect(calculateRewards(mode, {}))
      .toEqual({ xp: 0 })
  })

  it('rounds decimal XP down', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(125.9),
    }

    expect(calculateRewards(mode, {}))
      .toEqual({ xp: 125 })
  })

  it('accepts the minimum boundary of zero XP', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(0),
    }

    expect(calculateRewards(mode, {}))
      .toEqual({ xp: 0 })
  })

  it('accepts the maximum boundary of 500 XP', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(500),
    }

    expect(calculateRewards(mode, {}))
      .toEqual({ xp: 500 })
  })

  it('handles a null result', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(0),
    }

    expect(calculateRewards(mode, null))
      .toEqual({ xp: 0 })

    expect(mode.calculateXp)
      .toHaveBeenCalledWith({})
  })

  it('handles an undefined result', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(0),
    }

    expect(calculateRewards(mode, undefined))
      .toEqual({ xp: 0 })

    expect(mode.calculateXp)
      .toHaveBeenCalledWith({})
  })

  it('passes the correct result to the game mode', () => {
    const mode = {
      calculateXp: vi.fn().mockReturnValue(100),
    }

    const result = { correct: 10, won: true }

    calculateRewards(mode, result)

    expect(mode.calculateXp)
      .toHaveBeenCalledTimes(1)

    expect(mode.calculateXp)
      .toHaveBeenCalledWith(result)
  })
})