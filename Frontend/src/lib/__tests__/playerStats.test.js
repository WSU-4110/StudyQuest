import { describe, expect, it } from 'vitest'
import { coinBonusPercent, rewardsEarned, xpBonusPercent } from '../playerStats.js'

describe('coinBonusPercent', () => {
  it('adds 0.4% for each level above 1', () => {
    expect(coinBonusPercent(1)).toBe(0)
    expect(coinBonusPercent(2)).toBe(0.4)
    expect(coinBonusPercent(19)).toBe(7.2)
    expect(`+${coinBonusPercent(8)}%`).toBe('+2.8%')
  })

  it('stops at +20% from level 51', () => {
    expect(coinBonusPercent(51)).toBe(20)
    expect(coinBonusPercent(300)).toBe(20)
  })

  it('gives no bonus for a missing or odd level', () => {
    expect(coinBonusPercent(undefined)).toBe(0)
    expect(coinBonusPercent(0)).toBe(0)
    expect(coinBonusPercent(Number.NaN)).toBe(0)
  })
})

describe('xpBonusPercent', () => {
  it('adds 2% for each streak day after the first', () => {
    expect(xpBonusPercent(0)).toBe(0)
    expect(xpBonusPercent(1)).toBe(0)
    expect(xpBonusPercent(2)).toBe(2)
    expect(xpBonusPercent(4)).toBe(6)
  })

  it('stops at +20% from an 11-day streak', () => {
    expect(xpBonusPercent(11)).toBe(20)
    expect(xpBonusPercent(90)).toBe(20)
  })

  it('gives no bonus for a missing streak', () => {
    expect(xpBonusPercent(undefined)).toBe(0)
    expect(xpBonusPercent(Number.NaN)).toBe(0)
  })
})

describe('rewardsEarned', () => {
  const base = { xp: 100, currency: 15 }

  it('splits what the server awarded into base and bonus', () => {
    const totals = { xp_earned: 106, streak_days: 4, currency_earned: 16 }

    expect(rewardsEarned(totals, base)).toEqual({
      xp: 106,
      xpBonus: 6,
      streakDays: 4,
      currency: 16,
      coinBonus: 1,
    })
  })

  it('falls back to the base amounts when the server does not report them', () => {
    const plain = { xp: 100, xpBonus: 0, streakDays: 0, currency: 15, coinBonus: 0 }

    expect(rewardsEarned({ xp: 900 }, base)).toEqual(plain)
    expect(rewardsEarned(undefined, base)).toEqual(plain)
  })
})
