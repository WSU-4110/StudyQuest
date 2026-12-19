import { useEffect, useReducer, useRef, useState } from 'react'
import skullArmorSheet from '../assets/game-modes/boss/skull-armor.png'
import skullAttackSheet from '../assets/game-modes/boss/skull-attack.png'
import skullBindSheet from '../assets/game-modes/boss/skull-bind.png'
import skullChargeSheet from '../assets/game-modes/boss/skull-charge.png'
import skullChargingSheet from '../assets/game-modes/boss/skull-charging.png'
import skullDefeatSheet from '../assets/game-modes/boss/skull-defeat.png'
import skullDoomSheet from '../assets/game-modes/boss/skull-doom.png'
import skullEnrageSheet from '../assets/game-modes/boss/skull-enrage.png'
import skullHealSheet from '../assets/game-modes/boss/skull-heal.png'
import skullHurtSheet from '../assets/game-modes/boss/skull-hurt.png'
import skullIdleSheet from '../assets/game-modes/boss/skull-idle.png'
import skullPlagueSheet from '../assets/game-modes/boss/skull-plague.png'
import skullThrustSheet from '../assets/game-modes/boss/skull-thrust.png'
import wolfBiteSheet from '../assets/game-modes/boss/wolf-bite.png'
import wolfClawSheet from '../assets/game-modes/boss/wolf-claw.png'
import wolfIdleSheet from '../assets/game-modes/boss/wolf-idle.png'
import slimeSprite from '../assets/game-modes/boss-slime.svg'
import potionIcon from '../assets/game-modes/health-potion.svg'
import fiftyIcon from '../assets/game-modes/perk-fifty.svg'
import hintIcon from '../assets/game-modes/perk-hint.svg'
import shieldIcon from '../assets/game-modes/perk-shield.svg'
import runeIcon from '../assets/game-modes/powerup-double.svg'
import freezeIcon from '../assets/game-modes/powerup-freeze.svg'
import swapIcon from '../assets/game-modes/powerup-skip.svg'
import {
  applyItem,
  attackDamage,
  battleReport,
  bossName,
  createBattle,
  finisherMove,
  finisherReady,
  ITEM_IDS,
  ITEMS,
  moveAvailable,
  resolveRound,
  spendItem,
} from './bossBattleEngine.js'
import { loadBest, saveBest } from './personalBests.js'
import QuestionCard from './QuestionCard.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import useMyAvatar, { HIDDEN } from '../lib/useMyAvatar.js'
import { getBossMaxHp } from './scoring.js'
import { canUseFifty, canUseHint, getHint, pickEliminated } from './survivalEngine.js'
import {
  CORRECT_FEEDBACK_MS,
  useGameSession,
  WRONG_FEEDBACK_MS,
} from './useGameSession.js'

const MODE_ID = 'boss-battle'
const MESSAGE_MS = 1300
const BOSS_SPRITES = {
  slime: { id: 'slime', idle: slimeSprite, attacks: {}, reactions: {} },
  skull: {
    id: 'skull',
    idle: skullIdleSheet,
    idleSheet: true,
    charging: skullChargingSheet,
    attacks: {
      default: skullAttackSheet,
      slash: skullAttackSheet,
      thrust: skullThrustSheet,
      doom: skullDoomSheet,
      bind: skullBindSheet,
      plague: skullPlagueSheet,
    },
    reactions: {
      'boss-hit': skullHurtSheet,
      'boss-heal': skullHealSheet,
      'boss-defeated': skullDefeatSheet,
      'armor-up': skullArmorSheet,
      charge: skullChargeSheet,
      enrage: skullEnrageSheet,
    },
  },
  wolf: {
    id: 'wolf',
    idle: wolfIdleSheet,
    idleSheet: true,
    attacks: { default: wolfBiteSheet, bite: wolfBiteSheet, claw: wolfClawSheet },
    reactions: {},
  },
}

const ITEM_ICONS = {
  elixir: potionIcon,
  shield: shieldIcon,
  freeze: freezeIcon,
  rune: runeIcon,
  fifty: fiftyIcon,
  hint: hintIcon,
  swap: swapIcon,
}

const TYPE_TAGS = {
  short_answer: 'Typed answer: ×1.5 damage',
  true_false: 'True or false: ×0.75 damage',
}

function turnsText(count) {
  return `${count} ${count === 1 ? 'turn' : 'turns'}`
}

function introMessage(battle, settings) {
  return {
    text: `The ${bossName(settings)} blocks your path!`,
    snapshot: { playerHp: battle.playerHp, bossHp: battle.bossHp },
  }
}

function init({ settings, bossMaxHp, cardIds }) {
  const battle = createBattle(settings, bossMaxHp, { cardIds })
  const choosing = (settings.itemSlots ?? 0) > 0
  return {
    phase: choosing ? 'loadout' : 'messages',
    battle,
    move: null,
    pending: null,
    messages: choosing ? [] : [introMessage(battle, settings)],
    messageIndex: 0,
    help: null,
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'start':
      return {
        ...state,
        phase: 'messages',
        battle: action.battle,
        messages: [action.intro],
        messageIndex: 0,
      }
    case 'choose-move':
      return state.phase === 'menu'
        ? { ...state, phase: 'question', move: action.move }
        : state
    case 'answered':
      return { ...state, phase: 'feedback', pending: action.pending }
    case 'show-round':
      return {
        ...state,
        phase: 'messages',
        messages: state.pending.messages,
        messageIndex: 0,
      }
    case 'item-round':
      if (state.phase !== 'menu' || action.pending.messages.length === 0) return state
      return {
        ...state,
        phase: 'messages',
        pending: action.pending,
        messages: action.pending.messages,
        messageIndex: 0,
      }
    case 'question-item':
      if (state.phase !== 'question') return state
      return {
        ...state,
        battle: spendItem(state.battle, action.item),
        help: action.help ?? state.help,
      }
    case 'next-message': {
      if (state.phase !== 'messages') return state
      if (state.messageIndex + 1 < state.messages.length) {
        return { ...state, messageIndex: state.messageIndex + 1 }
      }
      if (!state.pending) return { ...state, phase: 'menu' }
      const battle = state.pending.next
      return {
        ...state,
        battle,
        pending: null,
        move: null,
        help: null,
        phase: battle.over ? 'over' : 'menu',
      }
    }
    default:
      return state
  }
}

function HpBar({ hp, max }) {
  const percent = (hp / max) * 100
  let level = 'high'
  if (percent <= 20) level = 'low'
  else if (percent <= 50) level = 'mid'

  return (
    <div className="hp-track" aria-hidden="true">
      <div className={`hp-fill ${level}`} style={{ width: `${percent}%` }} />
    </div>
  )
}

function EnergyBar({ energy, max }) {
  return (
    <div className="energy-bar" aria-label={`Energy ${energy} of ${max}`} role="img">
      {Array.from({ length: max }, (_, index) => (
        <span key={index} className={index < energy ? 'is-full' : undefined} />
      ))}
    </div>
  )
}

function StatusPanel({ name, hp, max, badges, children }) {
  return (
    <div className="battle-status">
      <div className="battle-status-top">
        <span className="battle-name">{name}</span>
        {badges.map((badge) => (
          <span key={badge.label} className={`battle-badge ${badge.tone}`}>
            {badge.label}
          </span>
        ))}
      </div>
      <HpBar hp={hp} max={max} />
      <span className="battle-hp-text">
        {hp} / {max} HP
      </span>
      {children}
    </div>
  )
}

function Popup({ message, forAnim }) {
  if (!message?.amount || message.anim !== forAnim) return null
  const sign = forAnim.endsWith('heal') ? '+' : '-'
  return (
    <span className={`damage-popup ${forAnim}`}>
      {sign}
      {message.amount}
    </span>
  )
}

function Loadout({ slots, onStart }) {
  const [picked, setPicked] = useState([])

  function toggle(id) {
    setPicked((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= slots) return current
      return [...current, id]
    })
  }

  return (
    <section className="loadout pixel-panel" aria-labelledby="loadout-heading">
      <h2 id="loadout-heading">Pack your bag</h2>
      <p className="loadout-note">
        Pick up to {slots} {slots === 1 ? 'item' : 'items'}. Each works once.
      </p>
      <div className="loadout-grid">
        {ITEM_IDS.map((id) => {
          const chosen = picked.includes(id)
          return (
            <button
              key={id}
              type="button"
              className={`loadout-item px-round${chosen ? ' is-picked' : ''}`}
              aria-pressed={chosen}
              disabled={!chosen && picked.length >= slots}
              onClick={() => toggle(id)}
            >
              <img className="pixel-icon" src={ITEM_ICONS[id]} alt="" width={32} height={32} />
              <span className="loadout-name">{ITEMS[id].name}</span>
              <span className="loadout-desc">{ITEMS[id].description}</span>
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className="start-btn pixel-btn pixel-btn--gold"
        onClick={() => onStart(picked)}
      >
        {picked.length === 0 ? 'Fight without items' : 'Enter the lair'}
      </button>
    </section>
  )
}

const SPORES = [
  { x: '9%', y: '34%', delay: '0s', tone: 0 },
  { x: '21%', y: '22%', delay: '-2.6s', tone: 1 },
  { x: '33%', y: '40%', delay: '-5.1s', tone: 2 },
  { x: '44%', y: '18%', delay: '-1.3s', tone: 0 },
  { x: '56%', y: '30%', delay: '-3.9s', tone: 1 },
  { x: '67%', y: '44%', delay: '-6.2s', tone: 0 },
  { x: '78%', y: '24%', delay: '-0.7s', tone: 2 },
  { x: '90%', y: '36%', delay: '-4.4s', tone: 1 },
]
const SPORE_TONES = {
  cave: ['#6ae8ff', '#c08aff', '#8af0b0'],
  woods: ['#f6e58a', '#c8f08a', '#fff6c0'],
  lava: ['#ff8a2a', '#ffd24a', '#ff5a1a'],
}

function bossStatus(state, flags) {
  const inRound = state.phase === 'messages' && state.pending !== null
  const shown = inRound
    ? state.messages.slice(0, state.messageIndex + 1).map((entry) => entry.anim)
    : []
  const since = (flag, start) =>
    Boolean(flags[flag]) && (!inRound || Boolean(state.battle[flag]) || shown.includes(start))
  let charging = Boolean(state.battle.charging)
  for (const anim of shown) {
    if (anim === 'charge') charging = true
    else if (anim === 'boss-attack') charging = false
  }
  return { charging, enraged: since('enraged', 'enrage'), stunned: since('stunned', 'stun') }
}

function bossBadges(flags) {
  const badges = []
  if (flags.enraged) badges.push({ label: 'Furious', tone: 'danger' })
  if (flags.frenzy) badges.push({ label: 'Frenzy', tone: 'danger' })
  if (flags.charging) badges.push({ label: 'Charging', tone: 'warning' })
  if (flags.armor > 0) badges.push({ label: `Armor ${flags.armor}`, tone: 'info' })
  if (flags.shards?.length > 0) badges.push({ label: `Shards ${flags.shards.length}`, tone: 'shard' })
  if (flags.stunned) badges.push({ label: 'Stunned', tone: 'warning' })
  if (flags.frozen) badges.push({ label: 'Frozen', tone: 'info' })
  return badges
}

function playerBadges(flags, streak, settings) {
  const badges = []
  if (flags.guarded) badges.push({ label: 'Guard', tone: 'info' })
  if (flags.parrying) badges.push({ label: 'Parry', tone: 'info' })
  if (flags.rune) badges.push({ label: 'Rune', tone: 'warning' })
  if (flags.poison > 0) badges.push({ label: `Poison ${flags.poison}`, tone: 'poison' })
  if (streak >= settings.critStreak - 1) badges.push({ label: 'Crit ready', tone: 'warning' })
  return badges
}

function CardTags({ battle, settings, question }) {
  if (!question) return null
  const tags = []
  if (settings.weakMultiplier && battle.weakPoint === question.id) {
    tags.push({ text: 'Weak point: attacks deal ×3', tone: 'is-weak' })
  }
  if (settings.shards && battle.shards.includes(question.id)) {
    tags.push({ text: 'Memory shard: get it right to shatter it', tone: 'is-shard' })
  }
  if (settings.typeMultipliers && TYPE_TAGS[question.type]) {
    tags.push({ text: TYPE_TAGS[question.type], tone: 'is-type' })
  }
  if (tags.length === 0) return null
  return (
    <ul className="battle-card-tags">
      {tags.map((tag) => (
        <li key={tag.text} className={`battle-card-tag ${tag.tone}`}>
          {tag.text}
        </li>
      ))}
    </ul>
  )
}

function BossBattle({ questions, settings, onFinish, recordKey }) {
  const bossMaxHp = getBossMaxHp(settings, questions.length)
  const name = bossName(settings)
  const difficulty = settings.difficulty ?? 'medium'
  const arena = Object.hasOwn(SPORE_TONES, settings.arena) ? settings.arena : 'cave'
  const bestKey = recordKey ? `${recordKey}:${difficulty}` : null
  const myAvatar = useMyAvatar()
  const [best] = useState(() => loadBest(MODE_ID, bestKey)?.turns ?? null)
  const [state, dispatch] = useReducer(
    reducer,
    { settings, bossMaxHp, cardIds: questions.map((q) => q.id) },
    init,
  )
  const { question, turn, stats, submitAnswer, skip } = useGameSession(
    questions,
    ({ streak, question: asked }) =>
      attackDamage(state.battle, settings, { move: state.move, streak, question: asked }).damage,
  )
  const finishedRef = useRef(false)
  const sprite = BOSS_SPRITES[settings.bossSprite] ?? BOSS_SPRITES.slime
  const preloadRef = useRef(null)

  useEffect(() => {
    const sheets = [...Object.values(sprite.attacks), ...Object.values(sprite.reactions)]
    if (sprite.charging) sheets.push(sprite.charging)
    preloadRef.current = sheets.map((src) => {
      const preload = new Image()
      preload.src = src
      return preload
    })
  }, [sprite])

  useEffect(() => {
    if (state.phase !== 'feedback') return undefined
    const timeout = setTimeout(
      () => dispatch({ type: 'show-round' }),
      state.pending.feedback.correct ? CORRECT_FEEDBACK_MS : WRONG_FEEDBACK_MS,
    )
    return () => clearTimeout(timeout)
  }, [state.phase, state.pending])

  useEffect(() => {
    if (state.phase !== 'messages') return undefined
    const timeout = setTimeout(
      () => dispatch({ type: 'next-message' }),
      MESSAGE_MS,
    )
    return () => clearTimeout(timeout)
  }, [state.phase, state.messageIndex])

  function finish(battle, won) {
    const levelName = settings.difficultyName ?? difficulty
    const prompts = Object.fromEntries(questions.map((q) => [q.id, q.prompt]))
    const raw = battleReport(battle, settings)
    const report = {
      ...raw,
      difficultyName: levelName,
      bossName: name,
      costly: raw.costly.map((card) => ({ ...card, prompt: prompts[card.id] ?? '' })),
    }
    let record = {}
    if (won && bestKey) {
      const newBest = best === null || battle.turns < best
      if (newBest) saveBest(MODE_ID, bestKey, { turns: battle.turns })
      record = {
        newBest,
        previousBest: best,
        bestNote:
          best === null
            ? `Fastest win on ${levelName}: ${turnsText(battle.turns)}. Beat it next time.`
            : `New fastest win on ${levelName}! ${turnsText(battle.turns)} (was ${best}).`,
      }
    }
    onFinish({
      ...stats,
      score: battle.damageDealt,
      won,
      outcome: won ? 'victory' : 'defeat',
      difficulty,
      turns: battle.turns,
      report,
      ...record,
    })
  }

  useEffect(() => {
    if (state.phase !== 'over' || finishedRef.current) return
    finishedRef.current = true
    finish(state.battle, state.battle.won)
  })

  function handleStart(items) {
    const battle = createBattle(settings, bossMaxHp, {
      cardIds: questions.map((q) => q.id),
      items,
    })
    dispatch({ type: 'start', battle, intro: introMessage(battle, settings) })
  }

  function handleAnswer(response) {
    const { move } = state
    const outcome = submitAnswer(response)
    if (!outcome) return

    const { damage, crit, bonuses } = attackDamage(state.battle, settings, {
      move,
      streak: outcome.stats.streak,
      question,
    })
    const round = resolveRound(
      state.battle,
      {
        move,
        correct: outcome.correct,
        damage,
        crit,
        bonuses,
        question,
        streak: outcome.stats.streak,
      },
      settings,
    )
    dispatch({
      type: 'answered',
      pending: {
        ...round,
        question,
        turn,
        feedback: {
          correct: outcome.correct,
          response,
          points: outcome.points,
        },
      },
    })
  }

  function handleMenuItem(item) {
    dispatch({ type: 'item-round', pending: applyItem(state.battle, item, settings) })
  }

  function handleQuestionItem(item) {
    if (item === 'fifty') {
      dispatch({ type: 'question-item', item, help: { turn, eliminated: pickEliminated(question) } })
    } else if (item === 'hint') {
      dispatch({ type: 'question-item', item, help: { turn, hint: getHint(question) } })
    } else if (item === 'swap' && skip()) {
      dispatch({ type: 'question-item', item })
    }
  }

  function handleFlee() {
    finishedRef.current = true
    finish(state.battle, false)
  }

  if (state.phase === 'loadout') {
    return (
      <section className="game-play battle">
        <Loadout slots={settings.itemSlots} onStart={handleStart} />
      </section>
    )
  }

  const message =
    state.phase === 'messages' || state.phase === 'over'
      ? state.messages[state.messageIndex]
      : null
  const hp = message
    ? message.snapshot
    : { playerHp: state.battle.playerHp, bossHp: state.battle.bossHp }
  const flags =
    state.phase === 'messages' && state.pending
      ? state.pending.next
      : state.battle
  const anim = message?.anim
  const { battle } = state

  const attackSheet =
    anim === 'boss-attack' ? (sprite.attacks[message.attack] ?? sprite.attacks.default ?? null) : null
  const reactionSheet = sprite.reactions[anim] ?? null
  const status = bossStatus(state, flags)
  const chargingSheet = status.charging ? (sprite.charging ?? null) : null
  let bossClass = `battle-sprite boss-sprite pixel-icon is-${sprite.id}`
  if (attackSheet) bossClass += ' sheet-attack'
  else if (reactionSheet) bossClass += ' sheet-once'
  else if (chargingSheet) bossClass += ' sheet-loop'
  else if (sprite.idleSheet) bossClass += ' sheet-idle'
  if (status.enraged) bossClass += ' enraged'
  if (anim === 'boss-hit' && !reactionSheet) bossClass += ' hit'
  if (anim === 'boss-attack' && !attackSheet) bossClass += ' lunge'
  if (anim === 'boss-heal') bossClass += ' regen'
  if (status.charging) bossClass += ' charging'
  if (status.stunned) bossClass += ' stunned'
  if (flags.frozen) bossClass += ' frozen'
  if (
    !reactionSheet &&
    (anim === 'boss-defeated' || (state.phase === 'over' && flags.won))
  ) {
    bossClass += ' defeated'
  }

  let heroClass = 'battle-sprite hero-sprite pixel-icon'
  if (anim === 'player-hit') heroClass += ' hit'
  if (anim === 'heal') heroClass += ' healing'
  if (flags.guarded || flags.parrying || anim === 'guard') heroClass += ' guarding'
  if (flags.poison > 0) heroClass += ' poisoned'
  if (anim === 'player-defeated' || (state.phase === 'over' && !flags.won)) {
    heroClass += ' defeated'
  }

  let textboxText = 'Choose your move.'
  if (message) textboxText = message.text
  else if (state.move) {
    textboxText = `${state.move.name}: answer correctly to pull it off!`
  }

  const cardQuestion =
    state.phase === 'feedback' ? state.pending.question : question
  const cardKey = state.phase === 'feedback' ? state.pending.turn : turn
  const finisher = finisherReady(battle, settings, stats.streak) ? finisherMove(settings) : null
  const moves = finisher ? [...settings.moves, finisher] : settings.moves
  const help = state.help?.turn === turn ? state.help : null
  const owned = (id) => battle.items[id] ?? 0
  const menuItems = ITEM_IDS.filter((id) => ITEMS[id].use === 'menu' && owned(id) > 0)
  const questionItems = ITEM_IDS.filter((id) => ITEMS[id].use === 'question' && owned(id) > 0)

  function questionItemUsable(id) {
    if (state.phase !== 'question' || !question) return false
    if (id === 'fifty') return !help?.eliminated && canUseFifty(question)
    if (id === 'hint') return !help?.hint && canUseHint(question)
    return questions.length > 1
  }

  return (
    <section className="game-play battle">
      <div className="battle-scene" data-arena={arena}>
        <div className="battle-room" aria-hidden="true">
          <span className="battle-cave" />
          <span className="battle-floor" />
          <span className="battle-ceiling" />
          <span className="battle-shade" />
          <span className="battle-glow battle-glow--pool" />
          <span className="battle-crack" />
          <span className="battle-falls" />
          <span className="battle-pool" />
          <span className="battle-glow battle-glow--purple" />
          <span className="battle-crystal battle-crystal--purple" />
          <span className="battle-glow battle-glow--cyan" />
          <span className="battle-crystal battle-crystal--cyan" />
          <span className="battle-mushrooms" />
          <span className="battle-sword" />
          <span className="battle-remains" />
          {SPORES.map((spore) => (
            <span
              key={spore.x}
              className="battle-spore"
              style={{
                '--x': spore.x,
                '--y': spore.y,
                '--delay': spore.delay,
                '--spore': SPORE_TONES[arena][spore.tone],
              }}
            />
          ))}
        </div>
        <div className="battle-row enemy-row">
          <StatusPanel
            name={name}
            hp={hp.bossHp}
            max={battle.bossMaxHp}
            badges={bossBadges(flags)}
          />
          <div className="sprite-spot">
            <img
              key={`boss-${state.messageIndex}-${anim}`}
              className={bossClass}
              src={attackSheet ?? reactionSheet ?? chargingSheet ?? sprite.idle}
              decoding="sync"
              alt={name}
              width={128}
              height={128}
            />
            <Popup
              key={`boss-pop-${state.messageIndex}`}
              message={message}
              forAnim="boss-hit"
            />
            <Popup
              key={`boss-heal-${state.messageIndex}`}
              message={message}
              forAnim="boss-heal"
            />
            <span className="platform" aria-hidden="true" />
          </div>
        </div>

        <div className="battle-row player-row">
          <div className="sprite-spot">
            <PixelAvatar
              key={`hero-${state.messageIndex}-${anim}`}
              className={heroClass}
              avatar={myAvatar.avatar}
              equipped={myAvatar.equipped}
              size={96}
              label="You"
              style={myAvatar.ready ? undefined : HIDDEN}
            />
            <Popup
              key={`hero-hit-${state.messageIndex}`}
              message={message}
              forAnim="player-hit"
            />
            <Popup
              key={`hero-heal-${state.messageIndex}`}
              message={message}
              forAnim="heal"
            />
            <span className="platform" aria-hidden="true" />
          </div>
          <StatusPanel
            name="You"
            hp={hp.playerHp}
            max={battle.playerMaxHp}
            badges={playerBadges(flags, stats.streak, settings)}
          >
            {settings.energy ? (
              <EnergyBar energy={flags.energy} max={settings.energy.max} />
            ) : null}
          </StatusPanel>
        </div>
      </div>

      <button
        type="button"
        className="battle-textbox px-round px-round--drop"
        onClick={() => dispatch({ type: 'next-message' })}
        disabled={state.phase !== 'messages'}
        aria-live="polite"
      >
        {textboxText}
        {state.phase === 'messages' ? (
          <span className="textbox-next" aria-hidden="true">
            ▼
          </span>
        ) : null}
      </button>

      {state.phase === 'menu' ? (
        <>
          <div className="move-menu">
            {moves.map((move) => {
              const usesLeft = battle.uses[move.id]
              const stuck = battle.locked === move.id
              let note = usesLeft == null ? 'Unlimited' : `${usesLeft} left`
              if (settings.energy) note = move.cost ? `${move.cost} energy` : 'Free'
              if (move.id === 'finisher') note = 'Ready!'
              if (stuck) note = 'Stuck'
              return (
                <button
                  key={move.id}
                  type="button"
                  className={`move-btn px-round px-round--raise ${move.kind}${move.id === 'finisher' ? ' finisher' : ''}`}
                  disabled={!moveAvailable(battle, settings, move)}
                  onClick={() => dispatch({ type: 'choose-move', move })}
                >
                  <span className="move-name">{move.name}</span>
                  <span className="move-desc">{move.description}</span>
                  <span className="move-uses">{note}</span>
                </button>
              )
            })}
          </div>
          {menuItems.length > 0 ? (
            <div className="battle-items" aria-label="Items">
              {menuItems.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="item-btn pixel-btn pixel-btn--ghost"
                  title={ITEMS[id].description}
                  onClick={() => handleMenuItem(id)}
                >
                  <img className="pixel-icon" src={ITEM_ICONS[id]} alt="" />
                  {ITEMS[id].name} ×{owned(id)}
                </button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {(state.phase === 'question' || state.phase === 'feedback') &&
      cardQuestion ? (
        <>
          <CardTags battle={battle} settings={settings} question={cardQuestion} />
          {state.phase === 'question' && questionItems.length > 0 ? (
            <div className="battle-items" aria-label="Items">
              {questionItems.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="item-btn pixel-btn pixel-btn--ghost"
                  title={ITEMS[id].description}
                  disabled={!questionItemUsable(id)}
                  onClick={() => handleQuestionItem(id)}
                >
                  <img className="pixel-icon" src={ITEM_ICONS[id]} alt="" />
                  {ITEMS[id].name} ×{owned(id)}
                </button>
              ))}
            </div>
          ) : null}
          <QuestionCard
            key={cardKey}
            question={cardQuestion}
            feedback={state.phase === 'feedback' ? state.pending.feedback : null}
            onSubmit={handleAnswer}
            eliminated={help?.eliminated ?? []}
            hint={help?.hint ?? null}
          />
        </>
      ) : null}

      {state.phase !== 'over' ? (
        <button
          type="button"
          className="quit-btn pixel-btn pixel-btn--ghost"
          onClick={handleFlee}
        >
          Flee
        </button>
      ) : null}
    </section>
  )
}

export default BossBattle
