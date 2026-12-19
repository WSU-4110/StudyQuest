import { formatCorrectAnswer, isCorrectAnswer, normalizeText, shuffle } from '../Game-Page/gameEngine.js'
import { isCloseMatch } from '../lib/answerMatch.js'

export const ROUND_SIZE = 7
export const MASTERED_LEVEL = 2
const CHOICES = 4
const DISTRACTOR_POOL = 6
const LONG_ANSWER = 60
const STORAGE_PREFIX = 'studyquest:mastery'

export function cardKey(question) {
  return [
    question.type,
    normalizeText(question.prompt),
    normalizeText(formatCorrectAnswer(question)),
  ].join('|')
}

export function isLongAnswer(text) {
  const value = String(text ?? '').trim()
  return value.length > LONG_ANSWER || value.includes('\n')
}

export function levelOf(progress, key) {
  return progress[key]?.level ?? 0
}

export function statusOf(progress, key) {
  if (!progress[key]) return 'new'
  return levelOf(progress, key) >= MASTERED_LEVEL ? 'mastered' : 'learning'
}

export function countStatuses(state) {
  const counts = { new: 0, learning: 0, mastered: 0 }
  for (const { key } of state.cards) counts[statusOf(state.progress, key)]++
  return counts
}

export function masteryPercent(state) {
  const possible = state.cards.length * MASTERED_LEVEL
  if (possible === 0) return 0
  const earned = state.cards.reduce(
    (sum, { key }) => sum + Math.min(levelOf(state.progress, key), MASTERED_LEVEL),
    0,
  )
  return Math.round((earned / possible) * 100)
}

const kindOf = (text) => (/\d/.test(text) ? 'number' : 'text')

export function distractorsFor(question, questions) {
  const kind = kindOf(question.answer)
  const long = isLongAnswer(question.answer)
  const seen = new Set([normalizeText(question.answer)])
  const found = []
  for (const other of questions) {
    if (other.type !== 'short_answer' || (!long && isLongAnswer(other.answer))) continue
    const text = normalizeText(other.answer)
    if (seen.has(text) || isCloseMatch(other.answer, question.answer)) continue
    seen.add(text)
    found.push(other.answer)
  }
  const distance = (text) =>
    (kindOf(text) === kind ? 0 : 1000) + Math.abs(text.length - question.answer.length)
  return found.sort((a, b) => distance(a) - distance(b))
}

export function asChoice(question, questions) {
  const picks = shuffle(distractorsFor(question, questions).slice(0, DISTRACTOR_POOL))
  const options = shuffle([question.answer, ...picks.slice(0, CHOICES - 1)])
  return {
    ...question,
    type: 'multiple_choice',
    options,
    correctIndexes: [options.indexOf(question.answer)],
  }
}

export function formatFor(question, level, questions) {
  if (question.type === 'multiple_choice') return 'choice'
  if (question.type === 'true_false') return 'true_false'
  const canChoose = distractorsFor(question, questions).length >= 2
  if (canChoose && (level === 0 || isLongAnswer(question.answer))) return 'choice'
  return 'typed'
}

export function pickRound(cards, progress, size = ROUND_SIZE) {
  const open = shuffle(cards.filter(({ key }) => statusOf(progress, key) !== 'mastered'))
  const learning = open
    .filter(({ key }) => progress[key])
    .sort((a, b) => levelOf(progress, a.key) - levelOf(progress, b.key))
  const fresh = open.filter(({ key }) => !progress[key])
  return [...learning, ...fresh].slice(0, size).map(({ key }) => key)
}

function present(state, key) {
  const { question } = state.cards.find((card) => card.key === key)
  const questions = state.cards.map((card) => card.question)
  const level = levelOf(state.progress, key)
  const status = statusOf(state.progress, key)
  const format = formatFor(question, level, questions)
  const shown =
    format === 'choice' && question.type === 'short_answer'
      ? asChoice(question, questions)
      : question
  return {
    key,
    format,
    level,
    status,
    missed: status === 'learning' && level === 0,
    retry: state.retried.includes(key),
    question: shown,
  }
}

function startRound(state, round) {
  const keys = pickRound(state.cards, state.progress)
  const base = { ...state, round, roundKeys: keys, retried: [], results: [], feedback: null }
  if (keys.length === 0) return { ...base, phase: 'done', queue: [], current: null }
  const [first, ...queue] = keys
  return { ...base, phase: 'question', queue, current: present(base, first) }
}

function readProgress(cards, saved) {
  const progress = {}
  for (const { key } of cards) {
    const level = saved?.[key]?.level
    if (Number.isInteger(level) && level >= 0) {
      progress[key] = { level: Math.min(level, MASTERED_LEVEL) }
    }
  }
  return progress
}

export function startMastery(questions, saved = {}) {
  const cards = []
  const seen = new Set()
  for (const question of questions) {
    const key = cardKey(question)
    if (seen.has(key)) continue
    seen.add(key)
    cards.push({ key, question })
  }
  const state = {
    cards,
    progress: readProgress(cards, saved?.progress),
    streak: 0,
    bestStreak: 0,
    turn: 0,
    resumeFrom: null,
  }
  const started = startRound(state, 1)
  if (started.phase === 'done' || Object.keys(state.progress).length === 0) return started
  return {
    ...state,
    phase: 'resume',
    resumeFrom: saved?.session ?? null,
    round: 1,
    roundKeys: [],
    queue: [],
    retried: [],
    results: [],
    feedback: null,
    current: null,
  }
}

const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0)

function restore(state, session) {
  const known = new Set(state.cards.map(({ key }) => key))
  const keep = (list) => (Array.isArray(list) ? list.filter((key) => known.has(key)) : [])
  const round = Math.max(1, count(session?.round))
  const results = Array.isArray(session?.results)
    ? session.results
        .filter((result) => known.has(result?.key) && typeof result.correct === 'boolean')
        .map(({ key, correct }) => ({ key, correct }))
    : []
  const base = {
    ...state,
    resumeFrom: null,
    streak: count(session?.streak),
    bestStreak: Math.max(count(session?.bestStreak), count(session?.streak)),
    round,
    roundKeys: keep(session?.roundKeys),
    retried: keep(session?.retried),
    results,
    feedback: null,
  }
  if (session?.phase === 'checkpoint' && base.roundKeys.length > 0) {
    return { ...base, phase: 'checkpoint', queue: [], current: null }
  }
  const queue = keep(session?.queue).filter((key) => statusOf(state.progress, key) !== 'mastered')
  if (queue.length === 0) return startRound(base, session ? round + 1 : 1)
  const [first, ...rest] = queue
  return { ...base, phase: 'question', queue: rest, current: present(base, first) }
}

export function snapshot(state) {
  const settled = state.phase === 'question' && state.feedback ? advance(state) : state
  return {
    progress: settled.progress,
    session: {
      phase: settled.phase,
      round: settled.round,
      roundKeys: settled.roundKeys,
      queue: settled.current ? [settled.current.key, ...settled.queue] : settled.queue,
      retried: settled.retried,
      results: settled.results,
      streak: settled.streak,
      bestStreak: settled.bestStreak,
    },
  }
}

function grade(state, correct, details) {
  const { key } = state.current
  const before = state.feedback?.before ?? {
    level: levelOf(state.progress, key),
    streak: state.streak,
  }
  const streak = correct ? before.streak + 1 : 0
  return {
    ...state,
    progress: {
      ...state.progress,
      [key]: { level: correct ? Math.min(before.level + 1, MASTERED_LEVEL) : 0 },
    },
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    feedback: { ...details, correct, before },
  }
}

export function responseForKey(current, index) {
  if (!current || index < 0) return null
  if (current.format === 'true_false') return index < 2 ? index === 0 : null
  if (current.format !== 'choice') return null
  const { options, correctIndexes } = current.question
  if (correctIndexes.length > 1 || index >= options.length) return null
  return [index]
}

function advance(state) {
  const { key } = state.current
  const missed = !state.feedback.correct
  const firstTry = !state.retried.includes(key)
  const retry = missed && firstTry && state.queue.length > 0
  const queue = retry ? [...state.queue, key] : state.queue
  const next = {
    ...state,
    turn: state.turn + 1,
    feedback: null,
    retried: retry ? [...state.retried, key] : state.retried,
    results: firstTry ? [...state.results, { key, correct: !missed }] : state.results,
  }
  if (queue.length === 0) {
    const finished = next.cards.every(({ key: card }) => statusOf(next.progress, card) === 'mastered')
    return { ...next, queue: [], current: null, phase: finished ? 'done' : 'checkpoint' }
  }
  const [upcoming, ...rest] = queue
  return { ...next, queue: rest, current: present(next, upcoming) }
}

export function masteryReducer(state, action) {
  const asking = state.phase === 'question' && !state.feedback
  switch (action.type) {
    case 'answer':
      if (!asking) return state
      return grade(state, isCorrectAnswer(state.current.question, action.response), {
        response: action.response,
      })
    case 'pick': {
      const response = asking ? responseForKey(state.current, action.index) : null
      if (response === null) return state
      return masteryReducer(state, { type: 'answer', response })
    }
    case 'give-up':
      if (!asking) return state
      return grade(state, false, { gaveUp: true })
    case 'override': {
      const { feedback } = state
      if (!feedback || feedback.correct || feedback.gaveUp) return state
      if (state.current.format !== 'typed') return state
      return grade(state, true, { ...feedback, countedByPlayer: true })
    }
    case 'next':
      if (state.phase !== 'question' || !state.feedback) return state
      return advance(state)
    case 'next-round':
      if (state.phase !== 'checkpoint') return state
      return startRound(state, state.round + 1)
    case 'resume':
      if (state.phase !== 'resume') return state
      return restore(state, state.resumeFrom)
    case 'reset':
      return startRound(
        {
          ...state,
          progress: {},
          streak: 0,
          bestStreak: 0,
          turn: state.turn + 1,
          resumeFrom: null,
        },
        1,
      )
    default:
      return state
  }
}

function storageKey(recordKey) {
  return `${STORAGE_PREFIX}:${recordKey}`
}

export function loadSave(recordKey) {
  try {
    const raw = localStorage.getItem(storageKey(recordKey))
    const saved = raw ? JSON.parse(raw) : null
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}

export function writeSave(recordKey, state) {
  if (state.phase === 'resume') return
  try {
    if (Object.keys(state.progress).length === 0) localStorage.removeItem(storageKey(recordKey))
    else localStorage.setItem(storageKey(recordKey), JSON.stringify(snapshot(state)))
  } catch {
    return
  }
}
