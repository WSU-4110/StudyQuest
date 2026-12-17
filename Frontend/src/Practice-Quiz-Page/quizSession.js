import { shuffle } from '../Game-Page/gameEngine.js'

const DRAFT_PREFIX = 'studyquest:practice-quiz:'

export function typeLabel(type) {
  if (type === 'multiple_choice') return 'Multiple choice'
  if (type === 'true_false') return 'True / false'
  return 'Short answer'
}

export function isAnswered(question, value) {
  if (question.type === 'multiple_choice') return Array.isArray(value) && value.length > 0
  if (question.type === 'true_false') return typeof value === 'boolean'
  return String(value ?? '').trim() !== ''
}

export function countAnswered(questions, responses) {
  return questions.filter((question) => isAnswered(question, responses[question.id])).length
}

export function findUnanswered(questions, responses, after = -1) {
  const total = questions.length
  for (let step = 1; step <= total; step++) {
    const index = (((after + step) % total) + total) % total
    if (!isAnswered(questions[index], responses[questions[index].id])) return index
  }
  return -1
}

export function newAttempt(questions, onlyIds = null) {
  const keep = onlyIds ? new Set(onlyIds) : null
  return {
    questions: shuffle(keep ? questions.filter((question) => keep.has(question.id)) : questions),
    responses: {},
    flagged: [],
    completionId: crypto.randomUUID(),
  }
}

function isValidResponse(question, value) {
  if (question.type === 'multiple_choice') {
    return (
      Array.isArray(value) &&
      value.every((i) => Number.isInteger(i) && i >= 0 && i < question.options.length)
    )
  }
  if (question.type === 'true_false') return typeof value === 'boolean'
  return typeof value === 'string'
}

export function restoreAttempt(saved, questions) {
  const order = saved?.order
  if (!Array.isArray(order) || order.length === 0) return null
  if (new Set(order).size !== order.length) return null

  const byId = new Map(questions.map((question) => [question.id, question]))
  if (!order.every((id) => byId.has(id))) return null

  const ordered = order.map((id) => byId.get(id))
  const responses = {}
  for (const question of ordered) {
    const value = saved.responses?.[question.id]
    if (value !== undefined && isValidResponse(question, value)) responses[question.id] = value
  }
  const inOrder = new Set(order)
  const flagged = Array.isArray(saved.flagged)
    ? saved.flagged.filter((id) => inOrder.has(id))
    : []
  if (countAnswered(ordered, responses) === 0 && flagged.length === 0) return null

  return {
    questions: ordered,
    responses,
    flagged,
    completionId:
      typeof saved.completionId === 'string' ? saved.completionId : crypto.randomUUID(),
  }
}

export function hasProgress(attempt) {
  return countAnswered(attempt.questions, attempt.responses) > 0 || attempt.flagged.length > 0
}

export function readDraft(setId) {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_PREFIX + setId))
  } catch {
    return null
  }
}

export function writeDraft(setId, attempt) {
  try {
    sessionStorage.setItem(
      DRAFT_PREFIX + setId,
      JSON.stringify({
        order: attempt.questions.map((question) => question.id),
        responses: attempt.responses,
        flagged: attempt.flagged,
        completionId: attempt.completionId,
      }),
    )
    return true
  } catch {
    return false
  }
}

export function clearDraft(setId) {
  try {
    sessionStorage.removeItem(DRAFT_PREFIX + setId)
    return true
  } catch {
    return false
  }
}
