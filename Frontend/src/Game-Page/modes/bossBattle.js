import bossBattleIcon from '../../assets/game-modes/boss-battle.svg'
import bossIcon from '../../assets/game-modes/boss-slime.svg'
import wrongIcon from '../../assets/game-modes/card-icon-false.svg'
import rightIcon from '../../assets/game-modes/card-icon-true.svg'
import starIcon from '../../assets/game-modes/dizzy-star.svg'
import shieldIcon from '../../assets/game-modes/perk-shield.svg'
import BossBattle from '../BossBattle.jsx'
import BossReport from '../BossReport.jsx'

const CORE = {
  critStreak: 3,
  critMultiplier: 1.5,
  attacksBeforeCharge: 2,
  stunMultiplier: 2,
  weakMultiplier: 3,
  overdrive: { streak: 5, damage: 300 },
}

const STRIKE = {
  id: 'strike',
  name: 'Strike',
  kind: 'attack',
  damage: 100,
  uses: null,
  cost: 0,
  description: '100 damage',
}

const EASY = {
  ...CORE,
  difficulty: 'easy',
  difficultyName: 'Easy',
  arena: 'woods',
  bossName: 'Dire Wolf',
  bossSprite: 'wolf',
  attacks: {
    normal: [
      { id: 'bite', name: 'Bite' },
      { id: 'claw', name: 'Claw Swipe' },
    ],
    charged: { id: 'bite', name: 'Savage Pounce' },
    chargeUp: 'crouches low for a huge pounce',
  },
  playerMaxHp: 120,
  bossHpPerCard: 75,
  minBossHp: 225,
  maxBossHp: 750,
  bossAttackMin: 6,
  bossAttackMax: 10,
  bossChargedDamage: 22,
  enrageBonus: 2,
  itemSlots: 3,
  moves: [
    STRIKE,
    { id: 'power-slam', name: 'Power Slam', kind: 'attack', damage: 180, uses: 4, description: '180 damage' },
    { id: 'guard', name: 'Guard', kind: 'guard', uses: 4, description: 'Block the next attack' },
    { id: 'potion', name: 'Potion', kind: 'heal', heal: 50, uses: 3, description: 'Heal 50 HP' },
  ],
}

const MEDIUM = {
  ...CORE,
  difficulty: 'medium',
  difficultyName: 'Medium',
  arena: 'cave',
  bossName: 'Slime King',
  playerMaxHp: 100,
  bossHpPerCard: 100,
  minBossHp: 300,
  maxBossHp: 1000,
  bossAttackMin: 8,
  bossAttackMax: 14,
  bossChargedDamage: 30,
  enrageBonus: 4,
  itemSlots: 2,
  typeMultipliers: { short_answer: 1.5, multiple_choice: 1, true_false: 0.75 },
  shards: { max: 5, reduction: 0.1, breakDamage: 60 },
  parryMultiplier: 2,
  bossMoves: ['armor'],
  specialChance: 0.3,
  armorAmount: 120,
  moves: [
    STRIKE,
    { id: 'power-slam', name: 'Power Slam', kind: 'attack', damage: 180, uses: 3, description: '180 damage' },
    { id: 'guard', name: 'Guard', kind: 'guard', uses: 3, description: 'Block the next attack' },
    { id: 'potion', name: 'Potion', kind: 'heal', heal: 40, uses: 2, description: 'Heal 40 HP' },
    { id: 'parry', name: 'Parry', kind: 'parry', uses: 2, description: 'Bounce the next attack back ×2' },
  ],
}

const HARD = {
  ...MEDIUM,
  difficulty: 'hard',
  difficultyName: 'Hard',
  arena: 'lava',
  bossName: 'Skull Tyrant',
  bossSprite: 'skull',
  attacks: {
    normal: [
      { id: 'slash', name: 'Bone Cleave' },
      { id: 'thrust', name: 'Grave Thrust' },
    ],
    charged: { id: 'doom', name: 'Doom Cleaver' },
    chargeUp: 'raises its blade and gathers dark fire',
    armor: { name: 'Bone Ward', raise: 'wraps itself in bone for' },
    sticky: { id: 'bind', name: 'Soul Chain', stuck: 'is chained' },
    toxic: { id: 'plague', name: 'Plague Breath' },
  },
  bossHpPerCard: 130,
  minBossHp: 400,
  maxBossHp: 1300,
  bossAttackMin: 9,
  bossAttackMax: 15,
  bossChargedDamage: 34,
  enrageBonus: 5,
  itemSlots: 1,
  phases: { frenzy: { at: 1 / 3 } },
  bossMoves: ['armor', 'sticky', 'regenerate', 'toxic'],
  specialChance: 0.4,
  armorAmount: 150,
  stickyDamage: 6,
  regenRate: 0.08,
  poison: { damage: 4, turns: 3, cureStreak: 2 },
  energy: { max: 6, start: 3, perCorrect: 1 },
  moves: [
    STRIKE,
    { id: 'power-slam', name: 'Power Slam', kind: 'attack', damage: 180, uses: null, cost: 2, description: '180 damage' },
    { id: 'guard', name: 'Guard', kind: 'guard', uses: null, cost: 2, description: 'Block the next attack' },
    { id: 'potion', name: 'Potion', kind: 'heal', heal: 40, uses: null, cost: 3, description: 'Heal 40 HP, cure poison' },
    { id: 'parry', name: 'Parry', kind: 'parry', uses: null, cost: 1, description: 'Bounce the next attack back ×2' },
  ],
}

export const DIFFICULTIES = [
  {
    id: 'easy',
    name: 'Easy',
    summary: 'Learn the ropes',
    xp: { perCorrect: 8, win: 60 },
    coins: { play: 15, win: 15 },
    settings: EASY,
  },
  {
    id: 'medium',
    name: 'Medium',
    summary: 'Adds new tricks',
    xp: { perCorrect: 10, win: 100 },
    coins: { play: 15, win: 25 },
    settings: MEDIUM,
  },
  {
    id: 'hard',
    name: 'Hard',
    summary: 'Every mechanic',
    xp: { perCorrect: 12, win: 200 },
    coins: { play: 15, win: 40 },
    settings: HARD,
  },
].map((level) => ({
  ...level,
  reward: `Win: +${level.xp.win} XP, ${level.coins.win} coins`,
}))

const XP_BY_DIFFICULTY = Object.fromEntries(DIFFICULTIES.map((level) => [level.id, level.xp]))
const COINS_BY_DIFFICULTY = Object.fromEntries(DIFFICULTIES.map((level) => [level.id, level.coins]))

/** @type {import('../gameModes.js').GameModeStrategy} */
export const bossBattle = {
  id: 'boss-battle',
  icon: bossBattleIcon,
  name: 'Boss Battle',
  scoreLabel: 'damage dealt',
  tagline: 'A turn-based duel with the dungeon’s bosses.',
  quickRules: [
    { icon: bossIcon, text: 'Bring the boss to 0 HP' },
    { icon: rightIcon, text: 'Answer right to land your move' },
    { icon: wrongIcon, text: 'Wrong answer: your move misses' },
    { icon: shieldIcon, text: 'Guard its big attack' },
    { icon: starIcon, text: 'Streaks power up your hits' },
  ],
  settings: MEDIUM,
  difficulties: DIFFICULTIES,
  defaultDifficulty: 'medium',
  minCards: 1,
  Component: BossBattle,
  Report: BossReport,
  isEligibleCard: () => true,
  calculateXp: ({ correct = 0, won = false, difficulty = 'medium' }) => {
    const xp = XP_BY_DIFFICULTY[difficulty] ?? XP_BY_DIFFICULTY.medium
    return correct * xp.perCorrect + (won ? xp.win : 0)
  },
  calculateCoins: ({ won = false, difficulty = 'medium' }) => {
    const coins = COINS_BY_DIFFICULTY[difficulty] ?? COINS_BY_DIFFICULTY.medium
    return won ? coins.win : coins.play
  },
}
