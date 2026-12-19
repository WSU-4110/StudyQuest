import { describe, it, expect, vi } from 'vitest'
import { bossBattle, DIFFICULTIES } from '../modes/bossBattle.js'
import { survival } from '../modes/survival.js'
import { memoryFlip } from '../modes/memoryFlip.js'
import { calculateRewards } from '../rewards.js'

// Mock the React component to isolate the XP calculation.
vi.mock('../BossBattle.jsx', () => ({
  default: () => null,
}))

vi.mock('../Survival.jsx', () => ({
  default: () => null,
}))

vi.mock('../MemoryFlip.jsx', () => ({
  default: () => null,
}))

describe('Boss Battle calculateXp', () => {
  it('awards 10 XP per correct answer', () => {
    expect(bossBattle.calculateXp({
      correct: 5,
      won: false,
    })).toBe(50)
  })

  it('awards an additional 100 XP for winning', () => {
    expect(bossBattle.calculateXp({
      correct: 5,
      won: true,
    })).toBe(150)
  })

  it('returns zero XP for empty input', () => {
    expect(bossBattle.calculateXp({})).toBe(0)
  })

  it('returns zero XP for no correct answers and a loss', () => {
    expect(bossBattle.calculateXp({
      correct: 0,
      won: false,
    })).toBe(0)
  })

  it('awards the victory bonus with zero correct answers', () => {
    expect(bossBattle.calculateXp({
      correct: 0,
      won: true,
    })).toBe(100)
  })

  it('defaults to no victory bonus when won is omitted', () => {
    expect(bossBattle.calculateXp({
      correct: 8,
    })).toBe(80)
  })

  it('calculates large XP amounts before the shared cap', () => {
    expect(bossBattle.calculateXp({
      correct: 50,
      won: true,
    })).toBe(600)
  })
})

describe('Boss Battle difficulties', () => {
  const byId = Object.fromEntries(DIFFICULTIES.map((level) => [level.id, level]))

  it('offers easy, medium and hard with medium first picked', () => {
    expect(DIFFICULTIES.map((level) => level.id)).toEqual(['easy', 'medium', 'hard'])
    expect(bossBattle.defaultDifficulty).toBe('medium')
    expect(DIFFICULTIES.map((level) => level.settings.itemSlots)).toEqual([3, 2, 1])
  })

  it('keeps easy simple and turns on every mechanic in hard', () => {
    const easy = byId.easy.settings
    const hard = byId.hard.settings
    expect(easy.weakMultiplier && easy.stunMultiplier && easy.overdrive).toBeTruthy()
    expect(easy.typeMultipliers ?? easy.shards ?? easy.phases ?? easy.bossMoves ?? easy.energy).toBeUndefined()
    expect(hard).toMatchObject({
      parryMultiplier: 2,
      bossMoves: ['armor', 'sticky', 'regenerate', 'toxic'],
    })
    expect(hard.typeMultipliers && hard.shards && hard.poison && hard.energy).toBeTruthy()
    expect(hard.phases.frenzy).toBeTruthy()
    expect(hard.moves.every((move) => move.uses === null && typeof move.cost === 'number')).toBe(true)
  })

  it('awards more XP on harder difficulties', () => {
    const result = { correct: 5, won: true }
    expect(bossBattle.calculateXp({ ...result, difficulty: 'easy' })).toBe(100)
    expect(bossBattle.calculateXp({ ...result, difficulty: 'medium' })).toBe(150)
    expect(bossBattle.calculateXp({ ...result, difficulty: 'hard' })).toBe(260)
    expect(bossBattle.calculateXp({ ...result, difficulty: 'nope' })).toBe(150)
  })
})

describe('Survival calculateXp', () => {
  it('awards 15 XP for one correct answer', () => {
    expect(survival.calculateXp({
      correct: 1,
    })).toBe(15)
  })

  it('awards 15 XP per correct answer', () => {
    expect(survival.calculateXp({
      correct: 5,
    })).toBe(75)
  })

  it('returns zero XP for no correct answers', () => {
    expect(survival.calculateXp({
      correct: 0,
    })).toBe(0)
  })

  it('returns zero XP for empty input', () => {
    expect(survival.calculateXp({})).toBe(0)
  })

  it('calculates large XP amounts before the shared cap', () => {
    expect(survival.calculateXp({
      correct: 40,
    })).toBe(600)
  })

  it('ignores unrelated result properties', () => {
    expect(survival.calculateXp({
      correct: 10,
      score: 500,
      won: true,
    })).toBe(150)
  })
})

describe('Memory Flip calculateXp', () => {
  it('awards 20 XP for one matched pair', () => {
    expect(memoryFlip.calculateXp({
      pairs: 1,
      mismatches: 0,
    })).toBe(20)
  })

  it('awards 20 XP per matched pair', () => {
    expect(memoryFlip.calculateXp({
      pairs: 5,
      mismatches: 0,
    })).toBe(100)
  })

  it('deducts 5 XP per mismatch', () => {
    expect(memoryFlip.calculateXp({
      pairs: 5,
      mismatches: 3,
    })).toBe(85)
  })

  it('returns zero XP for empty input', () => {
    expect(memoryFlip.calculateXp({})).toBe(0)
  })

  it('defaults mismatches to zero when omitted', () => {
    expect(memoryFlip.calculateXp({
      pairs: 3,
    })).toBe(60)
  })

  it('returns zero when deductions equal earned XP', () => {
    expect(memoryFlip.calculateXp({
      pairs: 1,
      mismatches: 4,
    })).toBe(0)
  })

  it('calculates negative XP before the shared clamp', () => {
    expect(memoryFlip.calculateXp({
      pairs: 1,
      mismatches: 5,
    })).toBe(-5)
  })

  it('prevents negative final XP through calculateRewards', () => {
    expect(calculateRewards(memoryFlip, {
      pairs: 1,
      mismatches: 5,
    })).toEqual({ xp: 0 })
  })
})