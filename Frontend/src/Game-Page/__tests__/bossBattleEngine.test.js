import { describe, it, expect } from 'vitest'
import { BOSS_NAME, createBattle, getMoveDamage, resolveRound } from '../bossBattleEngine.js'

// Small, fixed settings so expected numbers are easy to check by hand.
// These are test values, not the real game tuning.
function makeSettings(overrides = {}) {
  return {
    playerMaxHp: 10,
    critStreak: 3,
    critMultiplier: 1.5,
    attacksBeforeCharge: 2,
    bossAttackMin: 2,
    bossAttackMax: 4,
    bossChargedDamage: 8,
    enrageBonus: 1,
    moves: [STRIKE, GUARD, POTION],
    ...overrides,
  }
}

const STRIKE = { id: 'strike', name: 'Strike', kind: 'attack', damage: 10, uses: null }
const GUARD = { id: 'guard', name: 'Guard', kind: 'guard', uses: 2 }
const POTION = { id: 'potion', name: 'Potion', kind: 'heal', heal: 5, uses: 1 }

// random() === 0 always rolls the minimum boss damage and the first attack name.
const lowRoll = () => 0
const highRoll = () => 0.99

function makeBattle(overrides = {}) {
  return { ...createBattle(makeSettings(), 40), ...overrides }
}

function attack(correct = true, damage = 10) {
  return { move: STRIKE, correct, damage, crit: false }
}

function texts(messages) {
  return messages.map((message) => message.text)
}

describe('getMoveDamage', () => {
  const settings = makeSettings()

  it('deals the base damage below the crit streak', () => {
    expect(getMoveDamage(settings, STRIKE, 2)).toEqual({ damage: 10, crit: false })
  })

  it('crits when the streak exactly reaches critStreak', () => {
    expect(getMoveDamage(settings, STRIKE, 3)).toEqual({ damage: 15, crit: true })
  })

  it('still crits when the streak is above critStreak', () => {
    expect(getMoveDamage(settings, STRIKE, 7)).toEqual({ damage: 15, crit: true })
  })

  it('rounds crit damage to a whole number', () => {
    const weakStrike = { ...STRIKE, damage: 5 }

    expect(getMoveDamage(settings, weakStrike, 3)).toEqual({ damage: 8, crit: true })
  })

  it('deals no damage for guard and heal moves, even on a streak', () => {
    expect(getMoveDamage(settings, GUARD, 5)).toEqual({ damage: 0, crit: false })
    expect(getMoveDamage(settings, POTION, 5)).toEqual({ damage: 0, crit: false })
  })

  it('deals base damage with no streak', () => {
    expect(getMoveDamage(settings, STRIKE, 0)).toEqual({ damage: 10, crit: false })
  })
})

describe('resolveRound', () => {
  describe('player attacks', () => {
    it('damages the boss on a correct answer, then the boss attacks back', () => {
      const { next, messages } = resolveRound(makeBattle(), attack(), makeSettings(), lowRoll)

      expect(next.bossHp).toBe(30)
      expect(next.playerHp).toBe(8)
      expect(texts(messages)).toContain(`${BOSS_NAME} took 10 damage.`)
    })

    it('misses on a wrong answer and leaves the boss HP unchanged', () => {
      const { next, messages } = resolveRound(makeBattle(), attack(false), makeSettings(), lowRoll)

      expect(next.bossHp).toBe(40)
      expect(texts(messages)).toContain('Wrong answer. Your attack missed!')
    })

    it('never lowers the boss HP below 0', () => {
      const battle = makeBattle({ bossHp: 5 })
      const { next } = resolveRound(battle, attack(true, 50), makeSettings(), lowRoll)

      expect(next.bossHp).toBe(0)
    })

    it('announces a critical hit', () => {
      const action = { move: STRIKE, correct: true, damage: 15, crit: true }
      const { messages } = resolveRound(makeBattle(), action, makeSettings(), lowRoll)

      expect(texts(messages)).toContain('A critical hit!')
    })
  })

  describe('guard and heal', () => {
    it('blocks the boss attack completely after a correct guard', () => {
      const action = { move: GUARD, correct: true, damage: 0, crit: false }
      const { next, messages } = resolveRound(makeBattle(), action, makeSettings(), lowRoll)

      expect(next.playerHp).toBe(10)
      expect(next.guarded).toBe(false)
      expect(texts(messages)).toContain('You blocked it completely!')
    })

    it('does not guard on a wrong answer, so the boss hits', () => {
      const action = { move: GUARD, correct: false, damage: 0, crit: false }
      const { next } = resolveRound(makeBattle(), action, makeSettings(), lowRoll)

      expect(next.playerHp).toBe(8)
    })

    it('heals only up to max HP', () => {
      const action = { move: POTION, correct: true, damage: 0, crit: false }
      const { messages } = resolveRound(makeBattle({ playerHp: 8 }), action, makeSettings(), lowRoll)

      expect(texts(messages)).toContain('You recovered 2 HP.')
    })

    it('uses up one charge of a limited move', () => {
      const action = { move: GUARD, correct: true, damage: 0, crit: false }
      const { next } = resolveRound(makeBattle(), action, makeSettings(), lowRoll)

      expect(next.uses.guard).toBe(1)
    })

    it('does not count uses for a move with unlimited uses', () => {
      const { next } = resolveRound(makeBattle(), attack(), makeSettings(), lowRoll)

      expect(next.uses.strike).toBeNull()
    })
  })

  describe('boss behavior', () => {
    it('uses the random roll for boss damage', () => {
      const { next } = resolveRound(makeBattle(), attack(false), makeSettings(), highRoll)

      expect(next.playerHp).toBe(6)
    })

    it('enrages once the boss drops to exactly half HP and hits harder', () => {
      const battle = makeBattle({ bossHp: 30 })
      const { next, messages } = resolveRound(battle, attack(), makeSettings(), lowRoll)

      expect(next.bossHp).toBe(20)
      expect(next.enraged).toBe(true)
      expect(next.playerHp).toBe(7)
      expect(texts(messages)).toContain(`${BOSS_NAME} is furious! Its attacks grow stronger.`)
    })

    it('does not announce the enrage again when already enraged', () => {
      const battle = makeBattle({ bossHp: 20, enraged: true })
      const { messages } = resolveRound(battle, attack(), makeSettings(), lowRoll)

      expect(texts(messages)).not.toContain(`${BOSS_NAME} is furious! Its attacks grow stronger.`)
    })

    it('counts down normal attacks before a charge', () => {
      const { next } = resolveRound(makeBattle(), attack(false), makeSettings(), lowRoll)

      expect(next.attacksUntilCharge).toBe(1)
    })

    it('spends a turn charging instead of attacking when the countdown reaches 0', () => {
      const battle = makeBattle({ attacksUntilCharge: 0 })
      const { next } = resolveRound(battle, attack(false), makeSettings(), lowRoll)

      expect(next.charging).toBe(true)
      expect(next.playerHp).toBe(10)
    })

    it('releases the charged attack the next turn and resets the countdown', () => {
      const battle = makeBattle({ charging: true, attacksUntilCharge: 0 })
      const { next } = resolveRound(battle, attack(false), makeSettings(), lowRoll)

      expect(next.playerHp).toBe(2)
      expect(next.charging).toBe(false)
      expect(next.attacksUntilCharge).toBe(2)
    })

    it('lets a correct guard block the charged attack', () => {
      const battle = makeBattle({ charging: true })
      const action = { move: GUARD, correct: true, damage: 0, crit: false }
      const { next } = resolveRound(battle, action, makeSettings(), lowRoll)

      expect(next.playerHp).toBe(10)
    })
  })

  describe('ending the battle', () => {
    it('wins when the boss reaches 0 HP, and the boss does not attack back', () => {
      const battle = makeBattle({ bossHp: 10 })
      const { next, messages } = resolveRound(battle, attack(), makeSettings(), lowRoll)

      expect(next.over).toBe(true)
      expect(next.won).toBe(true)
      expect(next.playerHp).toBe(10)
      expect(messages.at(-1).text).toBe(`${BOSS_NAME} was defeated!`)
    })

    it('loses when the player reaches 0 HP', () => {
      const battle = makeBattle({ playerHp: 2 })
      const { next, messages } = resolveRound(battle, attack(false), makeSettings(), lowRoll)

      expect(next.playerHp).toBe(0)
      expect(next.over).toBe(true)
      expect(next.won).toBe(false)
      expect(messages.at(-1).text).toBe('You were knocked out...')
    })

    it('keeps the battle going when both sides still have HP', () => {
      const { next } = resolveRound(makeBattle(), attack(), makeSettings(), lowRoll)

      expect(next.over).toBe(false)
    })
  })

  it('records the HP at the moment of each message', () => {
    const { messages } = resolveRound(makeBattle(), attack(), makeSettings(), lowRoll)
    const hitMessage = messages.find((message) => message.anim === 'boss-hit')

    expect(hitMessage.snapshot).toEqual({ playerHp: 10, bossHp: 30 })
  })

  it('does not modify the battle object passed in', () => {
    const battle = makeBattle()
    const before = structuredClone(battle)

    resolveRound(battle, { move: GUARD, correct: true, damage: 0, crit: false }, makeSettings(), lowRoll)

    expect(battle).toEqual(before)
  })
})
