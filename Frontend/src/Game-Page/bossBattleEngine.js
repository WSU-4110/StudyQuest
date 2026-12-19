export const BOSS_NAME = 'Slime King'

const DEFAULT_ATTACKS = {
  normal: [{ name: 'Goo Splash' }, { name: 'Crown Bash' }],
  charged: { name: 'Goo Avalanche' },
  chargeUp: 'is gathering goo for a huge attack',
  armor: { name: 'Slime Armor', raise: 'hardens its goo into' },
  sticky: { name: 'Sticky Goo', stuck: 'is stuck in goo' },
  toxic: { name: 'Toxic Goo' },
}
const ELIXIR_HEAL = 50
const EXPOSED_MULTIPLIER = 1.5

export const ITEMS = {
  elixir: { name: 'Elixir', use: 'menu', description: 'Heal 50 HP and cure poison' },
  shield: { name: 'Shield Scroll', use: 'menu', description: 'Block the next attack' },
  freeze: { name: 'Frost Bomb', use: 'menu', description: 'The boss loses its next turn' },
  rune: { name: 'Power Rune', use: 'menu', description: 'Your next hit deals double' },
  fifty: { name: '50/50 Scroll', use: 'question', description: 'Remove two wrong choices' },
  hint: { name: 'Hint Scroll', use: 'question', description: 'Reveal the first letter' },
  swap: { name: 'Swap Scroll', use: 'question', description: 'Trade this question for another' },
}

export const ITEM_IDS = Object.keys(ITEMS)

export function bossName(settings) {
  return settings.bossName ?? BOSS_NAME
}

function bossAttacks(settings) {
  return { ...DEFAULT_ATTACKS, ...settings.attacks }
}

export function getMoveDamage(settings, move, streak) {
  if (move.kind !== 'attack') return { damage: 0, crit: false }
  const crit = streak >= settings.critStreak
  const damage = Math.round(move.damage * (crit ? settings.critMultiplier : 1))
  return { damage, crit }
}

export function finisherMove(settings) {
  if (!settings.overdrive) return null
  return {
    id: 'finisher',
    name: 'Overdrive',
    kind: 'attack',
    damage: settings.overdrive.damage,
    uses: null,
    cost: 0,
    description: `${settings.overdrive.damage} damage, once a battle`,
  }
}

export function finisherReady(battle, settings, streak) {
  return Boolean(settings.overdrive) && !battle.finisherUsed && streak >= settings.overdrive.streak
}

export function attackDamage(battle, settings, { move, streak = 0, question = null }) {
  if (move.kind !== 'attack') return { damage: 0, crit: false, bonuses: [] }
  const { damage: base, crit } = getMoveDamage(settings, move, streak)
  const bonuses = []
  let damage = base

  const typeBoost = settings.typeMultipliers?.[question?.type] ?? 1
  if (typeBoost !== 1) {
    damage *= typeBoost
    bonuses.push(typeBoost > 1 ? 'typed' : 'guess')
  }
  if (settings.weakMultiplier && question && battle.weakPoint === question.id) {
    damage *= settings.weakMultiplier
    bonuses.push('weak')
  }
  if (battle.stunned) {
    damage *= settings.stunMultiplier ?? 2
    bonuses.push('stun')
  }
  if (battle.rune) {
    damage *= 2
    bonuses.push('rune')
  }
  const shards = (battle.shards ?? []).filter((id) => id !== question?.id).length
  if (settings.shards && shards > 0) {
    damage *= Math.max(0, 1 - shards * settings.shards.reduction)
    bonuses.push('shards')
  }
  return { damage: Math.round(damage), crit, bonuses }
}

function countItems(items) {
  const counts = {}
  for (const id of items) {
    if (ITEMS[id]) counts[id] = (counts[id] ?? 0) + 1
  }
  return counts
}

export function createBattle(settings, bossMaxHp, { cardIds = [], items = [], random = Math.random } = {}) {
  return {
    playerHp: settings.playerMaxHp,
    playerMaxHp: settings.playerMaxHp,
    bossHp: bossMaxHp,
    bossMaxHp,
    uses: Object.fromEntries(
      settings.moves.map((move) => [move.id, move.uses]),
    ),
    guarded: false,
    charging: false,
    enraged: false,
    attacksUntilCharge: settings.attacksBeforeCharge,
    over: false,
    won: false,
    energy: settings.energy ? settings.energy.start : null,
    items: countItems(items),
    cardIds,
    weakPoint:
      settings.weakMultiplier && cardIds.length > 0
        ? cardIds[Math.floor(random() * cardIds.length)]
        : null,
    shards: [],
    special: null,
    armor: 0,
    stunned: false,
    frozen: false,
    rune: false,
    parrying: false,
    exposed: false,
    locked: null,
    poison: 0,
    frenzy: false,
    finisherUsed: false,
    turns: 0,
    damageDealt: 0,
    damageByMove: {},
    hpLostByCard: {},
  }
}

export function moveAvailable(battle, settings, move) {
  if (battle.locked === move.id) return false
  if (battle.uses[move.id] === 0) return false
  if (settings.energy && (move.cost ?? 0) > battle.energy) return false
  return true
}

function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1))
}

function attackRange(battle, settings) {
  const bonus = battle.enraged ? settings.enrageBonus : 0
  return { min: settings.bossAttackMin + bonus, max: settings.bossAttackMax + bonus }
}

export function describeIntent(battle, settings) {
  const attacks = bossAttacks(settings)
  const { min, max } = attackRange(battle, settings)
  const bonus = battle.enraged ? settings.enrageBonus : 0
  const range = `${min}–${max}`
  if (battle.frozen) return { kind: 'frozen', label: 'Frozen', detail: 'Loses its next turn' }
  if (battle.stunned) return { kind: 'stunned', label: 'Stunned', detail: 'Loses its next turn' }
  if (battle.charging) {
    return {
      kind: 'charged',
      label: `${attacks.charged.name} ${settings.bossChargedDamage + bonus}`,
      detail: settings.parryMultiplier ? 'Guard or Parry now!' : 'Guard now!',
    }
  }
  if (battle.attacksUntilCharge <= 0) {
    return { kind: 'charge', label: 'Charging up', detail: 'A huge attack comes next' }
  }
  if (battle.special === 'armor') return { kind: 'armor', label: attacks.armor.name, detail: `Gains ${settings.armorAmount} armor` }
  if (battle.special === 'sticky') return { kind: 'sticky', label: `${attacks.sticky.name} ${settings.stickyDamage + bonus}`, detail: 'Locks one of your moves' }
  if (battle.special === 'regenerate') return { kind: 'regenerate', label: 'Regenerate', detail: 'Hit it this turn to stop it' }
  if (battle.special === 'toxic') return { kind: 'toxic', label: `${attacks.toxic.name} ${range}`, detail: 'Poisons you' }
  return {
    kind: 'attack',
    label: battle.frenzy ? `Attack ${range} ×2` : `Attack ${range}`,
    detail: battle.frenzy ? 'Frenzy: hits twice' : 'A normal hit',
  }
}

function damageBoss(battle, amount, source) {
  const dealt = Math.min(battle.bossHp, amount)
  battle.bossHp -= dealt
  battle.damageDealt += dealt
  battle.damageByMove[source] = (battle.damageByMove[source] ?? 0) + dealt
}

function strikeBoss(battle, damage, source, c) {
  let rest = damage
  if (battle.armor > 0) {
    const soaked = Math.min(battle.armor, rest)
    battle.armor -= soaked
    rest -= soaked
    c.say(`Its armor soaked ${soaked} damage.`, { anim: 'armor' })
    if (battle.armor === 0) c.say('The armor shattered!')
  }
  if (rest <= 0) return
  damageBoss(battle, rest, source)
  c.say(`${c.name} took ${rest} damage.`, { anim: 'boss-hit', amount: rest })
}

function hurtPlayer(battle, amount, c) {
  const lost = Math.min(battle.playerHp, amount)
  battle.playerHp -= lost
  c.turn.taken += lost
}

function moveWeakPoint(battle, c) {
  const others = battle.cardIds.filter((id) => id !== battle.weakPoint)
  if (others.length === 0) return
  battle.weakPoint = others[Math.floor(c.random() * others.length)]
  c.say('A new weak point glows on another card.')
}

function playerTurn(battle, action, c) {
  const { move, correct, damage, crit, bonuses = [] } = action
  const { say } = c
  say(`You used ${move.name}!`)

  if (!correct) {
    if (move.kind === 'attack') say('Wrong answer. Your attack missed!')
    if (move.kind === 'guard') {
      say('Wrong answer. You stumbled out of your stance!')
    }
    if (move.kind === 'heal') say('Wrong answer. The potion fizzled out!')
    if (move.kind === 'parry') {
      battle.exposed = true
      say('Wrong answer. You fumbled the parry and left yourself open!')
    }
    return
  }

  if (move.kind === 'attack') {
    if (crit) say('A critical hit!')
    if (bonuses.includes('weak')) say('You hit its weak point! Triple damage.')
    if (bonuses.includes('typed')) say('Typed answers hit harder!')
    if (bonuses.includes('stun')) say('It’s stunned, so your hit lands double!')
    if (bonuses.includes('rune')) say('The Power Rune doubles your hit!')
    if (bonuses.includes('shards')) say('Its memory shards dull your hit.')
    battle.rune = false
    strikeBoss(battle, damage, move.id, c)
    c.turn.hit = true
    if (move.id === 'finisher') battle.finisherUsed = true
    if (bonuses.includes('weak')) moveWeakPoint(battle, c)
  } else if (move.kind === 'guard') {
    battle.guarded = true
    say("You raise your guard. The next attack won't land!", { anim: 'guard' })
  } else if (move.kind === 'heal') {
    const healed = Math.min(move.heal, battle.playerMaxHp - battle.playerHp)
    battle.playerHp += healed
    say(`You recovered ${healed} HP.`, { anim: 'heal', amount: healed })
    if (battle.poison > 0) {
      battle.poison = 0
      say('The potion also cured your poison.')
    }
  } else if (move.kind === 'parry') {
    battle.parrying = true
    say('You ready a parry. The next attack will bounce back!', { anim: 'guard' })
  }
}

function bossHit(battle, attack, damage, c, { charged = false } = {}) {
  const { say, settings } = c
  say(
    `${c.name} used ${attack.name}!`,
    attack.id ? { anim: 'boss-attack', attack: attack.id } : { anim: 'boss-attack' },
  )

  if (battle.guarded) {
    battle.guarded = false
    say('You blocked it completely!', { anim: 'guard' })
    if (charged && settings.stunMultiplier) {
      battle.stunned = true
      say(`${c.name} is stunned! Your next hit deals double damage.`, { anim: 'stun' })
    }
    return false
  }

  if (battle.parrying) {
    battle.parrying = false
    const reflected = Math.round(damage * (settings.parryMultiplier ?? 2))
    say(`You parried! ${reflected} damage bounced back.`, { anim: 'guard' })
    strikeBoss(battle, reflected, 'parry', c)
    return false
  }

  let taken = damage
  if (battle.exposed) {
    battle.exposed = false
    taken = Math.round(damage * EXPOSED_MULTIPLIER)
    say('Your fumbled parry left you wide open!')
  }
  hurtPlayer(battle, taken, c)
  say(`You took ${taken} damage.`, { anim: 'player-hit', amount: taken })
  return true
}

function lockableMoves(battle, settings) {
  return settings.moves.filter(
    (move) => move.id !== settings.moves[0].id && moveAvailable(battle, settings, move),
  )
}

function performSpecial(battle, special, bonus, c) {
  const { settings, say, random } = c
  const attacks = bossAttacks(settings)
  if (special === 'armor') {
    battle.armor += settings.armorAmount
    say(`${c.name} ${attacks.armor.raise} ${settings.armorAmount} armor!`, { anim: 'armor-up' })
  } else if (special === 'sticky') {
    const landed = bossHit(battle, attacks.sticky, settings.stickyDamage + bonus, c)
    const options = lockableMoves(battle, settings)
    if (landed && options.length > 0) {
      const move = options[Math.floor(random() * options.length)]
      battle.locked = move.id
      say(`Your ${move.name} ${attacks.sticky.stuck} for a turn!`, { anim: 'sticky' })
    }
  } else if (special === 'regenerate') {
    if (c.turn.hit) {
      say(`${c.name} tried to regenerate, but your hit broke its focus!`)
      return
    }
    const healed = Math.min(
      Math.round(battle.bossMaxHp * settings.regenRate),
      battle.bossMaxHp - battle.bossHp,
    )
    battle.bossHp += healed
    say(`${c.name} regenerated ${healed} HP.`, { anim: 'boss-heal', amount: healed })
  } else if (special === 'toxic') {
    const { min, max } = attackRange(battle, settings)
    const landed = bossHit(battle, attacks.toxic, randomInt(random, min, max), c)
    if (landed && battle.playerHp > 0) {
      battle.poison = settings.poison.turns
      say(
        `You’re poisoned! You’ll lose ${settings.poison.damage} HP a turn for ${settings.poison.turns} turns.`,
        { anim: 'poison' },
      )
    }
  }
}

function bossTurn(battle, c) {
  const { settings, random, say } = c
  if (battle.frozen) {
    battle.frozen = false
    say(`${c.name} is frozen solid and loses its turn!`, { anim: 'freeze' })
    return
  }
  if (battle.stunned) {
    battle.stunned = false
    say(`${c.name} is still dazed and can’t attack.`)
    return
  }

  const bonus = battle.enraged ? settings.enrageBonus : 0
  const special = battle.special
  battle.special = null

  if (battle.charging) {
    battle.charging = false
    battle.attacksUntilCharge = settings.attacksBeforeCharge
    bossHit(battle, bossAttacks(settings).charged, settings.bossChargedDamage + bonus, c, {
      charged: true,
    })
    return
  }

  if (battle.attacksUntilCharge <= 0) {
    battle.charging = true
    const counter = settings.parryMultiplier ? 'Guard or Parry' : 'Guard'
    say(`${c.name} ${bossAttacks(settings).chargeUp}. ${counter} next turn!`, {
      anim: 'charge',
    })
    return
  }

  if (special) {
    performSpecial(battle, special, bonus, c)
    return
  }

  battle.attacksUntilCharge -= 1
  const hits = battle.frenzy ? 2 : 1
  for (let hit = 0; hit < hits && battle.playerHp > 0 && battle.bossHp > 0; hit++) {
    const { normal } = bossAttacks(settings)
    const attack = normal[randomInt(random, 0, normal.length - 1)]
    const damage =
      randomInt(random, settings.bossAttackMin, settings.bossAttackMax) + bonus
    bossHit(battle, attack, damage, c)
  }
}

function canUseSpecial(battle, settings, special) {
  if (special === 'armor') return battle.armor === 0
  if (special === 'sticky') return lockableMoves(battle, settings).length > 0
  if (special === 'regenerate') return battle.bossHp < battle.bossMaxHp * 0.8
  if (special === 'toxic') return Boolean(settings.poison) && battle.poison === 0
  return false
}

function planSpecial(battle, settings, random) {
  battle.special = null
  const specials = settings.bossMoves ?? []
  if (specials.length === 0) return
  if (describeIntent(battle, settings).kind !== 'attack') return
  if (random() >= settings.specialChance) return
  const options = specials.filter((special) => canUseSpecial(battle, settings, special))
  if (options.length === 0) return
  battle.special = options[Math.floor(random() * options.length)]
}

function checkPhases(battle, c) {
  const { settings, say } = c
  if (!battle.enraged && battle.bossHp <= battle.bossMaxHp / 2) {
    battle.enraged = true
    say(`${c.name} is furious! Its attacks grow stronger.`, {
      anim: 'enrage',
    })
  }
  const frenzy = settings.phases?.frenzy
  if (frenzy && !battle.frenzy && battle.bossHp <= battle.bossMaxHp * frenzy.at) {
    battle.frenzy = true
    say(`${c.name} goes into a frenzy! Its normal attacks hit twice.`, {
      anim: 'enrage',
    })
  }
}

function win(battle, c) {
  battle.over = true
  battle.won = true
  c.say(`${c.name} was defeated!`, { anim: 'boss-defeated' })
}

function endOfRound(battle, c) {
  const { settings, say } = c
  if (battle.poison > 0 && battle.playerHp > 0 && settings.poison) {
    battle.poison -= 1
    hurtPlayer(battle, settings.poison.damage, c)
    say(`Poison deals ${settings.poison.damage} damage.`, {
      anim: 'player-hit',
      amount: settings.poison.damage,
    })
  }
  if (battle.parrying) {
    battle.parrying = false
    say('Nothing came at you, so the parry was wasted.')
  }
  battle.exposed = false
}

// Returns the battle after one full round plus the messages to play back.
// Each message carries an HP snapshot so the bars update as the text plays.
export function resolveRound(battle, action, settings, random = Math.random) {
  const next = {
    ...battle,
    uses: { ...battle.uses },
    items: { ...battle.items },
    shards: [...(battle.shards ?? [])],
    damageByMove: { ...battle.damageByMove },
    hpLostByCard: { ...battle.hpLostByCard },
  }
  const messages = []
  const say = (text, extra = {}) =>
    messages.push({
      text,
      ...extra,
      snapshot: { playerHp: next.playerHp, bossHp: next.bossHp },
    })
  const c = { settings, random, say, name: bossName(settings), turn: { hit: false, taken: 0 } }
  const { move, correct } = action
  const cardId = action.question?.id ?? null

  next.turns = (next.turns ?? 0) + 1
  next.locked = null
  if (next.uses[move.id] != null) next.uses[move.id] -= 1
  if (settings.energy) next.energy = Math.max(0, next.energy - (move.cost ?? 0))

  playerTurn(next, action, c)

  if (settings.shards && cardId !== null) {
    if (correct && next.shards.includes(cardId)) {
      next.shards = next.shards.filter((id) => id !== cardId)
      say('You got right a card you missed before and shattered a memory shard!', {
        anim: 'shard-break',
      })
      damageBoss(next, settings.shards.breakDamage, 'shards')
      say(`${c.name} took ${settings.shards.breakDamage} damage.`, {
        anim: 'boss-hit',
        amount: settings.shards.breakDamage,
      })
    } else if (
      !correct &&
      !next.shards.includes(cardId) &&
      next.shards.length < settings.shards.max
    ) {
      next.shards.push(cardId)
      say(`${c.name} feeds on your mistake and grows a memory shard.`, { anim: 'shard' })
    }
  }

  if (correct && settings.energy) {
    next.energy = Math.min(settings.energy.max, next.energy + settings.energy.perCorrect)
  }
  if (
    correct &&
    next.poison > 0 &&
    settings.poison &&
    (action.streak ?? 0) >= settings.poison.cureStreak
  ) {
    next.poison = 0
    say('Your focus burns the poison away!')
  }

  if (next.bossHp <= 0) {
    win(next, c)
    return { next, messages }
  }

  checkPhases(next, c)
  bossTurn(next, c)

  if (next.bossHp <= 0) {
    win(next, c)
    return { next, messages }
  }

  endOfRound(next, c)

  if (cardId !== null && !correct && c.turn.taken > 0) {
    next.hpLostByCard[cardId] = (next.hpLostByCard[cardId] ?? 0) + c.turn.taken
  }

  if (next.playerHp <= 0) {
    next.over = true
    say('You were knocked out...', { anim: 'player-defeated' })
    return { next, messages }
  }

  planSpecial(next, settings, random)
  return { next, messages }
}

export function applyItem(battle, itemId, settings) {
  if (!(battle.items[itemId] > 0) || ITEMS[itemId]?.use !== 'menu') {
    return { next: battle, messages: [] }
  }
  const next = { ...battle, items: { ...battle.items, [itemId]: battle.items[itemId] - 1 } }
  const messages = []
  const say = (text, extra = {}) =>
    messages.push({
      text,
      ...extra,
      snapshot: { playerHp: next.playerHp, bossHp: next.bossHp },
    })
  const name = bossName(settings)

  say(`You used the ${ITEMS[itemId].name}!`)
  if (itemId === 'elixir') {
    const healed = Math.min(ELIXIR_HEAL, next.playerMaxHp - next.playerHp)
    next.playerHp += healed
    say(`You recovered ${healed} HP.`, { anim: 'heal', amount: healed })
    if (next.poison > 0) {
      next.poison = 0
      say('The elixir cured your poison.')
    }
  } else if (itemId === 'shield') {
    next.guarded = true
    say("A magic shield surrounds you. The next attack won't land!", { anim: 'guard' })
  } else if (itemId === 'freeze') {
    next.frozen = true
    say(`${name} is frozen! It will lose its next turn.`, { anim: 'freeze' })
  } else if (itemId === 'rune') {
    next.rune = true
    say('The Power Rune glows. Your next hit deals double!')
  }
  return { next, messages }
}

export function spendItem(battle, itemId) {
  if (!(battle.items[itemId] > 0)) return battle
  return { ...battle, items: { ...battle.items, [itemId]: battle.items[itemId] - 1 } }
}

export function battleReport(battle, settings) {
  const names = Object.fromEntries(settings.moves.map((move) => [move.id, move.name]))
  names.finisher = 'Overdrive'
  names.parry = 'Parry'
  names.shards = 'Shattered shards'
  const damage = Object.entries(battle.damageByMove)
    .filter(([, amount]) => amount > 0)
    .map(([id, amount]) => ({ id, name: names[id] ?? id, amount }))
    .sort((a, b) => b.amount - a.amount)
  const costly = Object.entries(battle.hpLostByCard)
    .map(([id, lost]) => ({ id: Number(id), lost }))
    .sort((a, b) => b.lost - a.lost)
    .slice(0, 3)
  return { turns: battle.turns, damage, costly }
}
