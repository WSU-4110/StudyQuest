// Helpers for the study set editor's cards ({ type, question, answer,
// options, correctIndexes, imagePath }).

import { cardImages } from './cardImages.js'

const hasText = (value) => String(value ?? '').trim() !== ''

// A card the user hasn't touched. These are dropped on save without a warning.
export function isCardBlank(card) {
  if (hasText(card.question) || cardImages(card).length > 0) return false
  if (card.type === 'multiple_choice') return !(card.options ?? []).some(hasText)
  if (card.type === 'true_false') return true
  return !hasText(card.answer)
}

// What a card still needs before it can be saved, or null when it's ready.
export function cardProblem(card) {
  if (!hasText(card.question)) return 'add a question'

  if (card.type === 'multiple_choice') {
    const options = card.options ?? []
    if (options.filter(hasText).length < 2) return 'fill in at least two options'
    const correct = (card.correctIndexes ?? []).some((index) => hasText(options[index]))
    return correct ? null : 'tick a filled-in option as correct'
  }

  if (card.type === 'true_false') {
    return typeof card.answer === 'boolean' ? null : 'choose true or false'
  }

  return hasText(card.answer) ? null : 'add an answer'
}

export function moveItem(list, from, to) {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

// "Card 2: add an answer. Card 5: add a question." Lists at most `limit` cards.
export function describeUnfinished(unfinished, limit = 3) {
  const shown = unfinished
    .slice(0, limit)
    .map(({ number, problem }) => `Card ${number}: ${problem}.`)
  const more = unfinished.length - shown.length
  return [...shown, ...(more > 0 ? [`And ${more} more.`] : [])].join(' ')
}
