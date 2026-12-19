import { describe, expect, it } from 'vitest'
import {
  applyItem,
  attackDamage,
  battleReport,
  createBattle,
  describeIntent,
  finisherMove,
  finisherReady,
  moveAvailable,
  resolveRound,
  spendItem,
} from '../bossBattleEngine.js'

const STRIKE = { id: 'strike', name: 'Strike', kind: 'attack', damage: 10, uses: null, cost: 0 }
const GUARD = { id: 'guard', name: 'Guard', kind: 'guard', uses: 2, cost: 2 }
const POTION = { id: 'potion', name: 'Potion', kind: 'heal', heal: 5, uses: 1, cost: 3 }
const PARRY = { id: 'parry', name: 'Parry', kind: 'parry', uses: 2, cost: 1 }

function makeSettings(overrides = {}) {
  return {
    playerMaxHp: 20,
    critStreak: 3,
    critMultiplier: 1.5,
    attacksBeforeCharge: 2,
    bossAttackMin: 2,
    bossAttackMax: 4,
    bossChargedDamage: 8,
    enrageBonus: 1,
    moves: [STRIKE, GUARD, POTION, PARRY],
    ...overrides,
  }
}

const low = () => 0
const card = (id, type = 'multiple_choice') => ({ id, type, prompt: `Q${id}` })
const texts = (messages) => messages.map((message) => message.text)

function play(battle, action, settings, random = low) {
  return resolveRound(
    battle,
    { crit: false, damage: 0, bonuses: [], correct: true, ...action },
    settings,
    random,
  )
}

describe('boss attack names', () => {
  const attacks = {
    normal: [
      { id: 'bite', name: 'Bite' },
      { id: 'claw', name: 'Claw Swipe' },
    ],
    charged: { id: 'bite', name: 'Savage Pounce' },
    chargeUp: 'crouches low for a huge pounce',
  }
  const settings = makeSettings({ bossName: 'Dire Wolf', attacks })
  const attackOf = (messages) => messages.find((message) => message.anim === 'boss-attack')

  it('uses the boss’s own attacks and says which one for its animation', () => {
    const first = play(createBattle(settings, 100), { move: STRIKE, damage: 1 }, settings, () => 0)
    expect(attackOf(first.messages)).toMatchObject({ text: 'Dire Wolf used Bite!', attack: 'bite' })

    const second = play(createBattle(settings, 100), { move: STRIKE, damage: 1 }, settings, () => 0.99)
    expect(attackOf(second.messages)).toMatchObject({
      text: 'Dire Wolf used Claw Swipe!',
      attack: 'claw',
    })
  })

  it('charges up and lands the big attack in its own words', () => {
    const charging = play(
      { ...createBattle(settings, 100), attacksUntilCharge: 0 },
      { move: STRIKE, damage: 1 },
      settings,
    )
    expect(texts(charging.messages)).toContain(
      'Dire Wolf crouches low for a huge pounce. Guard next turn!',
    )
    expect(describeIntent(charging.next, settings).label).toBe('Savage Pounce 8')

    const pounce = play(charging.next, { move: STRIKE, damage: 1 }, settings)
    expect(attackOf(pounce.messages)).toMatchObject({
      text: 'Dire Wolf used Savage Pounce!',
      attack: 'bite',
    })
  })

  it('names special moves in the boss’s own words and tags them for their animations', () => {
    const bone = makeSettings({
      bossName: 'Skull Tyrant',
      attacks: {
        armor: { name: 'Bone Ward', raise: 'wraps itself in bone for' },
        sticky: { id: 'bind', name: 'Soul Chain', stuck: 'is chained' },
        toxic: { id: 'plague', name: 'Plague Breath' },
      },
      armorAmount: 15,
      stickyDamage: 1,
      poison: { damage: 2, turns: 2, cureStreak: 2 },
    })
    const planned = (special) => ({ ...createBattle(bone, 100), special })
    const use = (special) => play(planned(special), { move: STRIKE, correct: false }, bone).messages

    expect(describeIntent(planned('armor'), bone).label).toBe('Bone Ward')
    expect(describeIntent(planned('sticky'), bone).label).toBe('Soul Chain 1')
    expect(describeIntent(planned('toxic'), bone).label).toBe('Plague Breath 2–4')

    expect(use('armor')).toContainEqual(
      expect.objectContaining({
        text: 'Skull Tyrant wraps itself in bone for 15 armor!',
        anim: 'armor-up',
      }),
    )
    const chained = use('sticky')
    expect(attackOf(chained)).toMatchObject({ text: 'Skull Tyrant used Soul Chain!', attack: 'bind' })
    expect(texts(chained)).toContain('Your Guard is chained for a turn!')
    expect(attackOf(use('toxic'))).toMatchObject({
      text: 'Skull Tyrant used Plague Breath!',
      attack: 'plague',
    })
    expect(attackOf(use(null))).toMatchObject({ text: 'Skull Tyrant used Goo Splash!' })
  })

  it('keeps the slime attacks, with no attack id, when a boss has none of its own', () => {
    const plain = makeSettings()
    const { messages } = play(createBattle(plain, 100), { move: STRIKE, damage: 1 }, plain)
    expect(attackOf(messages)).toMatchObject({ text: 'Slime King used Goo Splash!' })
    expect(attackOf(messages)).not.toHaveProperty('attack')
  })
})

describe('attack damage', () => {
  const settings = makeSettings({
    typeMultipliers: { short_answer: 1.5, multiple_choice: 1, true_false: 0.75 },
    weakMultiplier: 3,
    stunMultiplier: 2,
    shards: { max: 5, reduction: 0.1, breakDamage: 6 },
  })
  const battle = createBattle(settings, 100)
  const hit = (overrides, question) =>
    attackDamage({ ...battle, ...overrides }, settings, { move: STRIKE, streak: 0, question })

  it('hits harder for typed answers and softer for true or false', () => {
    expect(hit({}, card(1, 'short_answer'))).toEqual({ damage: 15, crit: false, bonuses: ['typed'] })
    expect(hit({}, card(1, 'true_false'))).toEqual({ damage: 8, crit: false, bonuses: ['guess'] })
    expect(hit({}, card(1)).damage).toBe(10)
  })

  it('triples on the weak point and doubles when stunned or boosted by a rune', () => {
    expect(hit({ weakPoint: 1 }, card(1)).damage).toBe(30)
    expect(hit({ weakPoint: 2 }, card(1)).damage).toBe(10)
    expect(hit({ stunned: true }, card(1)).damage).toBe(20)
    expect(hit({ rune: true }, card(1)).damage).toBe(20)
  })

  it('is dulled by each memory shard except the one about to shatter', () => {
    expect(hit({ shards: [1, 2, 3] }, card(4)).damage).toBe(7)
    expect(hit({ shards: [1, 2, 3] }, card(1)).damage).toBe(8)
  })

  it('does nothing for moves that are not attacks', () => {
    expect(attackDamage(battle, settings, { move: GUARD, streak: 5 }).damage).toBe(0)
  })
})

describe('boss intents', () => {
  const settings = makeSettings({ parryMultiplier: 2, armorAmount: 30 })
  const battle = createBattle(settings, 100)
  const intent = (overrides) => describeIntent({ ...battle, ...overrides }, settings)

  it('shows the damage range of a normal attack', () => {
    expect(intent({})).toMatchObject({ kind: 'attack', label: 'Attack 2–4' })
    expect(intent({ enraged: true }).label).toBe('Attack 3–5')
    expect(intent({ frenzy: true }).label).toBe('Attack 2–4 ×2')
  })

  it('warns about the charge and the big hit', () => {
    expect(intent({ attacksUntilCharge: 0 }).kind).toBe('charge')
    expect(intent({ charging: true })).toMatchObject({
      kind: 'charged',
      label: 'Goo Avalanche 8',
      detail: 'Guard or Parry now!',
    })
    expect(describeIntent({ ...battle, charging: true }, makeSettings()).detail).toBe('Guard now!')
  })

  it('shows lost turns and special moves', () => {
    expect(intent({ frozen: true }).kind).toBe('frozen')
    expect(intent({ stunned: true }).kind).toBe('stunned')
    expect(intent({ special: 'armor' })).toMatchObject({ label: 'Slime Armor', detail: 'Gains 30 armor' })
  })
})

describe('stun, parry and guard', () => {
  it('stuns the boss when the charged attack is blocked', () => {
    const settings = makeSettings({ stunMultiplier: 2 })
    const battle = { ...createBattle(settings, 100), charging: true }
    const { next, messages } = play(battle, { move: GUARD }, settings)

    expect(next.stunned).toBe(true)
    expect(next.playerHp).toBe(20)
    expect(texts(messages)).toContain('Slime King is stunned! Your next hit deals double damage.')

    const { damage, bonuses } = attackDamage(next, settings, { move: STRIKE, question: card(1) })
    const after = play(next, { move: STRIKE, damage, bonuses, question: card(1) }, settings)
    expect(after.next.bossHp).toBe(80)
    expect(after.next.stunned).toBe(false)
    expect(after.next.playerHp).toBe(20)
    expect(texts(after.messages)).toContain('Slime King is still dazed and can’t attack.')
  })

  it('bounces an attack back after a right parry', () => {
    const settings = makeSettings({ parryMultiplier: 2 })
    const { next, messages } = play(createBattle(settings, 100), { move: PARRY }, settings)

    expect(next.playerHp).toBe(20)
    expect(next.bossHp).toBe(96)
    expect(next.damageByMove.parry).toBe(4)
    expect(texts(messages)).toContain('You parried! 4 damage bounced back.')
  })

  it('leaves the player open after a wrong parry', () => {
    const settings = makeSettings({ parryMultiplier: 2 })
    const { next, messages } = play(createBattle(settings, 100), { move: PARRY, correct: false }, settings)

    expect(next.playerHp).toBe(17)
    expect(texts(messages)).toContain('Your fumbled parry left you wide open!')
  })

  it('wastes a parry when nothing attacks', () => {
    const settings = makeSettings({ parryMultiplier: 2 })
    const battle = { ...createBattle(settings, 100), attacksUntilCharge: 0 }
    const { next, messages } = play(battle, { move: PARRY }, settings)

    expect(next.parrying).toBe(false)
    expect(texts(messages)).toContain('Nothing came at you, so the parry was wasted.')
  })
})

describe('memory shards', () => {
  const settings = makeSettings({ shards: { max: 2, reduction: 0.1, breakDamage: 6 } })

  it('grows a shard for each missed card, up to the limit', () => {
    let battle = createBattle(settings, 100)
    const miss = (id) => play(battle, { move: STRIKE, correct: false, question: card(id) }, settings).next

    battle = miss(1)
    expect(battle.shards).toEqual([1])
    battle = miss(1)
    expect(battle.shards).toEqual([1])
    battle = miss(2)
    battle = miss(3)
    expect(battle.shards).toEqual([1, 2])
  })

  it('shatters a shard for bonus damage when that card is answered right', () => {
    const battle = { ...createBattle(settings, 100), shards: [1, 2] }
    const { next, messages } = play(battle, { move: STRIKE, damage: 10, question: card(1) }, settings)

    expect(next.shards).toEqual([2])
    expect(next.bossHp).toBe(84)
    expect(next.damageByMove).toMatchObject({ strike: 10, shards: 6 })
    expect(texts(messages)).toContain(
      'You got right a card you missed before and shattered a memory shard!',
    )
  })
})

describe('weak point', () => {
  const settings = makeSettings({ weakMultiplier: 3 })

  it('marks one of the cards at the start', () => {
    expect(createBattle(settings, 100, { cardIds: [4, 5], random: low }).weakPoint).toBe(4)
    expect(createBattle(makeSettings(), 100, { cardIds: [4, 5] }).weakPoint).toBeNull()
  })

  it('moves to another card once it is hit', () => {
    const battle = createBattle(settings, 100, { cardIds: [1, 2, 3], random: low })
    const { next, messages } = play(
      battle,
      { move: STRIKE, damage: 30, bonuses: ['weak'], question: card(1) },
      settings,
    )

    expect(next.weakPoint).toBe(2)
    expect(texts(messages)).toContain('A new weak point glows on another card.')
  })
})

describe('boss phases', () => {
  it('attacks twice in a frenzy', () => {
    const settings = makeSettings({ phases: { frenzy: { at: 1 / 3 } } })
    const battle = { ...createBattle(settings, 90), bossHp: 40 }
    const { next, messages } = play(battle, { move: STRIKE, damage: 20 }, settings)

    expect(next.frenzy).toBe(true)
    expect(messages.filter((message) => message.anim === 'boss-attack')).toHaveLength(2)
    expect(next.playerHp).toBe(14)
  })
})

describe('special boss moves', () => {
  it('plans a special move instead of a plain attack', () => {
    const settings = makeSettings({ bossMoves: ['armor'], specialChance: 1, armorAmount: 15 })
    const { next } = play(createBattle(settings, 100), { move: STRIKE, correct: false }, settings)

    expect(next.special).toBe('armor')
    expect(describeIntent(next, settings).kind).toBe('armor')

    const after = play(next, { move: STRIKE, correct: false }, { ...settings, specialChance: 0 })
    expect(after.next.armor).toBe(15)
  })

  it('soaks damage with armor until it shatters', () => {
    const settings = makeSettings()
    let battle = { ...createBattle(settings, 100), armor: 15 }
    let result = play(battle, { move: STRIKE, damage: 10 }, settings)
    expect(result.next).toMatchObject({ armor: 5, bossHp: 100 })

    battle = result.next
    result = play(battle, { move: STRIKE, damage: 10 }, settings)
    expect(result.next).toMatchObject({ armor: 0, bossHp: 95 })
    expect(texts(result.messages)).toContain('The armor shattered!')
  })

  it('locks a move with sticky goo for one turn', () => {
    const settings = makeSettings({ bossMoves: ['sticky'], specialChance: 0, stickyDamage: 1 })
    const battle = { ...createBattle(settings, 100), special: 'sticky' }
    const { next, messages } = play(battle, { move: STRIKE, correct: false }, settings)

    expect(next.locked).toBe('guard')
    expect(next.playerHp).toBe(19)
    expect(moveAvailable(next, settings, GUARD)).toBe(false)
    expect(texts(messages)).toContain('Your Guard is stuck in goo for a turn!')

    expect(play(next, { move: STRIKE, correct: false }, settings).next.locked).toBeNull()
  })

  it('regenerates unless the player lands a hit that turn', () => {
    const settings = makeSettings({ bossMoves: ['regenerate'], specialChance: 0, regenRate: 0.1 })
    const battle = { ...createBattle(settings, 100), bossHp: 60, special: 'regenerate' }

    expect(play(battle, { move: STRIKE, correct: false }, settings).next.bossHp).toBe(70)

    const { next, messages } = play(battle, { move: STRIKE, damage: 10 }, settings)
    expect(next.bossHp).toBe(50)
    expect(texts(messages)).toContain(
      'Slime King tried to regenerate, but your hit broke its focus!',
    )
  })

  it('poisons with toxic goo and ticks each turn', () => {
    const settings = makeSettings({
      bossMoves: ['toxic'],
      specialChance: 0,
      poison: { damage: 2, turns: 2, cureStreak: 2 },
    })
    const battle = { ...createBattle(settings, 100), special: 'toxic' }
    let { next } = play(battle, { move: STRIKE, correct: false }, settings)
    expect(next).toMatchObject({ poison: 1, playerHp: 16 })

    next = play(next, { move: STRIKE, correct: false }, settings).next
    expect(next).toMatchObject({ poison: 0, playerHp: 12 })
  })

  it('cures poison with a potion or a streak', () => {
    const settings = makeSettings({ poison: { damage: 2, turns: 2, cureStreak: 2 } })
    const poisoned = { ...createBattle(settings, 100), poison: 2, playerHp: 10 }

    expect(play(poisoned, { move: POTION }, settings).next.poison).toBe(0)
    const { next, messages } = play(poisoned, { move: STRIKE, damage: 10, streak: 2 }, settings)
    expect(next.poison).toBe(0)
    expect(texts(messages)).toContain('Your focus burns the poison away!')
    expect(play(poisoned, { move: STRIKE, damage: 10, streak: 1 }, settings).next.poison).toBe(1)
  })
})

describe('energy', () => {
  const settings = makeSettings({ energy: { max: 3, start: 1, perCorrect: 1 } })

  it('blocks moves the player cannot afford', () => {
    const battle = createBattle(settings, 100)
    expect(battle.energy).toBe(1)
    expect(moveAvailable(battle, settings, STRIKE)).toBe(true)
    expect(moveAvailable(battle, settings, GUARD)).toBe(false)
  })

  it('fills from right answers up to the max and is spent on moves', () => {
    let battle = createBattle(settings, 100)
    battle = play(battle, { move: STRIKE, damage: 1 }, settings).next
    battle = play(battle, { move: STRIKE, damage: 1 }, settings).next
    battle = play(battle, { move: STRIKE, damage: 1 }, settings).next
    expect(battle.energy).toBe(3)

    battle = play(battle, { move: GUARD, correct: false }, settings).next
    expect(battle.energy).toBe(1)
  })
})

describe('overdrive finisher', () => {
  const settings = makeSettings({ overdrive: { streak: 5, damage: 50 } })

  it('unlocks at a 5 answer streak and can land once', () => {
    const battle = createBattle(settings, 100)
    expect(finisherReady(battle, settings, 4)).toBe(false)
    expect(finisherReady(battle, settings, 5)).toBe(true)

    const finisher = finisherMove(settings)
    expect(finisher).toMatchObject({ id: 'finisher', damage: 50 })
    const { next } = play(battle, { move: finisher, damage: 50 }, settings)
    expect(next.finisherUsed).toBe(true)
    expect(finisherReady(next, settings, 9)).toBe(false)
  })

  it('stays off without overdrive settings', () => {
    expect(finisherMove(makeSettings())).toBeNull()
    expect(finisherReady(createBattle(makeSettings(), 100), makeSettings(), 9)).toBe(false)
  })
})

describe('items', () => {
  const settings = makeSettings()
  const stocked = () =>
    createBattle(settings, 100, { items: ['elixir', 'shield', 'freeze', 'rune', 'fifty', 'bogus'] })

  it('packs only known items', () => {
    expect(stocked().items).toEqual({ elixir: 1, shield: 1, freeze: 1, rune: 1, fifty: 1 })
  })

  it('heals and cures with the elixir, once', () => {
    const battle = { ...stocked(), playerHp: 5, poison: 2 }
    const { next, messages } = applyItem(battle, 'elixir', settings)
    expect(next).toMatchObject({ playerHp: 20, poison: 0 })
    expect(next.items.elixir).toBe(0)
    expect(texts(messages)).toContain('You used the Elixir!')
    expect(applyItem(next, 'elixir', settings)).toEqual({ next, messages: [] })
  })

  it('blocks with the shield, freezes the boss and powers up with the rune', () => {
    const shielded = applyItem(stocked(), 'shield', settings).next
    expect(play(shielded, { move: STRIKE, correct: false }, settings).next.playerHp).toBe(20)

    const frozen = applyItem(stocked(), 'freeze', settings).next
    const { next, messages } = play(frozen, { move: STRIKE, correct: false }, settings)
    expect(next.playerHp).toBe(20)
    expect(texts(messages)).toContain('Slime King is frozen solid and loses its turn!')

    const runed = applyItem(stocked(), 'rune', settings).next
    const { damage, bonuses } = attackDamage(runed, settings, { move: STRIKE, question: card(1) })
    expect(damage).toBe(20)
    expect(play(runed, { move: STRIKE, damage, bonuses }, settings).next.rune).toBe(false)
  })

  it('leaves question items to the question screen', () => {
    const battle = stocked()
    expect(applyItem(battle, 'fifty', settings).next).toBe(battle)
    expect(spendItem(battle, 'fifty').items.fifty).toBe(0)
    const spent = spendItem(battle, 'fifty')
    expect(spendItem(spent, 'fifty')).toBe(spent)
  })
})

describe('battle report', () => {
  it('ranks damage by move and the misses that cost the most HP', () => {
    const settings = makeSettings({ parryMultiplier: 2, overdrive: { streak: 5, damage: 50 } })
    const battle = {
      ...createBattle(settings, 100),
      turns: 6,
      damageByMove: { strike: 30, guard: 0, parry: 10, shards: 12, finisher: 50 },
      hpLostByCard: { 1: 5, 2: 9, 3: 1, 4: 7 },
    }
    const report = battleReport(battle, settings)

    expect(report.turns).toBe(6)
    expect(report.damage.map((row) => row.name)).toEqual([
      'Overdrive',
      'Strike',
      'Shattered shards',
      'Parry',
    ])
    expect(report.costly).toEqual([
      { id: 2, lost: 9 },
      { id: 4, lost: 7 },
      { id: 1, lost: 5 },
    ])
  })

  it('only blames a card for HP lost when it was missed', () => {
    const settings = makeSettings()
    let battle = createBattle(settings, 100)
    battle = play(battle, { move: STRIKE, correct: false, question: card(1) }, settings).next
    battle = play(battle, { move: STRIKE, damage: 10, question: card(2) }, settings).next
    expect(battle.hpLostByCard).toEqual({ 1: 2 })
    expect(battle.turns).toBe(2)
  })
})
