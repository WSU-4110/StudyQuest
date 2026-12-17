import { mathToPlain } from './mathMarkup.js'

export const LIBRARY_SORTS = [
  { value: 'recent', label: 'Recently edited' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'cards', label: 'Most cards' },
]

export const DEFAULT_LIBRARY_SORT = 'recent'

const timeOf = (value) => Date.parse(value ?? '') || 0
export const lastEdited = (set) => Math.max(timeOf(set.updatedAt), timeOf(set.createdAt))

// Every word has to appear somewhere in the title, subject or tags.
export function setMatchesSearch(set, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = [set.title, set.subject, ...(set.tags ?? [])].join(' ').toLowerCase()
  return words.every((word) => text.includes(word))
}

const COMPARE = {
  recent: (a, b) => lastEdited(b) - lastEdited(a),
  newest: (a, b) => timeOf(b.createdAt) - timeOf(a.createdAt),
  oldest: (a, b) => timeOf(a.createdAt) - timeOf(b.createdAt),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }),
  cards: (a, b) => (b.cards?.length ?? 0) - (a.cards?.length ?? 0),
}

export function browseSets(sets, { query = '', sort = DEFAULT_LIBRARY_SORT } = {}) {
  const compare = COMPARE[sort] ?? COMPARE[DEFAULT_LIBRARY_SORT]
  return sets.filter((set) => setMatchesSearch(set, query)).sort(compare)
}

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
]

// "just now", "5 minutes ago", "yesterday", "3 weeks ago".
export function formatAgo(timestamp, now = Date.now()) {
  if (!timestamp) return ''
  const seconds = Math.round((now - timestamp) / 1000)
  if (seconds < 60) return 'just now'
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return format.format(-Math.floor(seconds / size), unit)
  }
  return 'just now'
}

// The text of a card that a search can match, with formatted math as plain text.
function cardText(card) {
  const answer = card.type === 'true_false' ? (card.answer ? 'true' : 'false') : card.answer
  return [card.question, answer, ...(card.options ?? [])]
    .filter((part) => typeof part === 'string')
    .map(mathToPlain)
    .join(' ')
    .toLowerCase()
}

export function cardMatchesSearch(card, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = cardText(card)
  return words.every((word) => text.includes(word))
}

const TYPE_NAMES = {
  short_answer: 'short answer',
  multiple_choice: 'multiple choice',
  true_false: 'true / false',
}

// "8 short answer · 3 multiple choice", in a fixed order.
export function describeCardTypes(cards) {
  const counts = {}
  for (const card of cards ?? []) {
    const type = card.type ?? 'short_answer'
    counts[type] = (counts[type] ?? 0) + 1
  }
  return Object.keys(TYPE_NAMES)
    .filter((type) => counts[type])
    .map((type) => `${counts[type]} ${TYPE_NAMES[type]}`)
    .join(' · ')
}
